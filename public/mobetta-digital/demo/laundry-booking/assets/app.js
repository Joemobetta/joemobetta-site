/* ==========================================================================
   FreshFold — local demo app logic
   No build step, no server, no paid services. Orders live in localStorage.
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Config & constants
     ------------------------------------------------------------------------ */

  const STORAGE_KEY = 'freshfold.orders.v1';
  const LATEST_KEY = 'freshfold.latestOrder.v1';
  const DAY_MS = 86400000;

  const TIME_WINDOWS = [
    '8:00 AM – 10:00 AM',
    '10:00 AM – 12:00 PM',
    '12:00 PM – 2:00 PM',
    '2:00 PM – 4:00 PM',
    '4:00 PM – 6:00 PM',
    '6:00 PM – 8:00 PM'
  ];

  const SERVICES = {
    washfold: {
      label: 'Wash & fold',
      rate: 2.25,
      unit: 'lb',
      min: 8,
      max: 100,
      defaultValue: 10,
      qtyInputId: 'washfoldQty',
      panelId: 'washfoldQtyPanel',
      unitWord: 'lb'
    },
    drycleaning: {
      label: 'Dry cleaning',
      rate: 6.50,
      unit: 'item',
      min: 1,
      max: 30,
      defaultValue: 3,
      qtyInputId: 'drycleaningQty',
      panelId: 'drycleaningQtyPanel',
      unitWord: 'items'
    }
  };

  const STATUSES = ['Scheduled', 'Picked up', 'Washing', 'Out for delivery', 'Delivered'];

  const NEXT_ACTION = {
    'Scheduled': 'Mark picked up',
    'Picked up': 'Start washing',
    'Washing': 'Send out for delivery',
    'Out for delivery': 'Mark delivered'
  };

  const TRACK_NOTES = {
    'Scheduled': 'Your pickup is scheduled. We will see you in your pickup window.',
    'Picked up': 'Your laundry is on the van and heading to the wash.',
    'Washing': 'Your laundry is being washed, dried and folded with care.',
    'Out for delivery': 'Your driver is on the way. Keep an eye out during your delivery window.',
    'Delivered': 'Delivered. We hope everything smells fresh!'
  };

  const moneyFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  });

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */

  function escapeHTML(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function formatMoney(value) {
    return moneyFormatter.format(Number(value) || 0);
  }

  function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function motion(preferred) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'auto';
    }
    return preferred;
  }

  function startOfToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function addDays(date, days) {
    const next = new Date(date.getTime());
    next.setDate(next.getDate() + days);
    return next;
  }

  function toISODate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function parseISODate(iso) {
    const parts = String(iso).split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function dayOffset(iso) {
    return Math.round((parseISODate(iso).getTime() - startOfToday().getTime()) / DAY_MS);
  }

  function formatDay(iso) {
    if (!iso) return '—';
    const short = parseISODate(iso).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
    const offset = dayOffset(iso);
    if (offset === 0) return 'Today · ' + short;
    if (offset === 1) return 'Tomorrow · ' + short;
    if (offset === -1) return 'Yesterday · ' + short;
    return short;
  }

  function formatLongDay(iso) {
    return parseISODate(iso).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
  }

  function formatPhone(value) {
    const raw = String(value == null ? '' : value).trim();
    let digits = raw.replace(/\D/g, '');
    if (digits.length === 11 && digits.charAt(0) === '1') {
      digits = digits.slice(1);
    }
    if (digits.length === 10) {
      return '(' + digits.slice(0, 3) + ') ' + digits.slice(3, 6) + '-' + digits.slice(6);
    }
    return raw;
  }

  function quantityText(quantity, unit) {
    if (unit === 'item') {
      return quantity + ' ' + (quantity === 1 ? 'item' : 'items');
    }
    return quantity + ' ' + unit;
  }

  function statusSlug(status) {
    return String(status).toLowerCase().replace(/\s+/g, '-');
  }

  /* ------------------------------------------------------------------------
     Local storage layer
     ------------------------------------------------------------------------ */

  function readStore(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function isValidOrder(order) {
    return Boolean(
      order &&
      typeof order === 'object' &&
      typeof order.id === 'string' &&
      typeof order.number === 'string' &&
      SERVICES[order.service] &&
      STATUSES.indexOf(order.status) !== -1 &&
      order.customer &&
      typeof order.customer.name === 'string' &&
      typeof order.pickupDate === 'string' &&
      typeof order.deliveryDate === 'string'
    );
  }

  function readStoredOrders() {
    const raw = readStore(STORAGE_KEY);
    if (raw === null) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      return parsed.filter(isValidOrder);
    } catch (error) {
      return null;
    }
  }

  function saveOrders() {
    return writeStore(STORAGE_KEY, JSON.stringify(orders));
  }

  function buildSeedOrders() {
    const today = startOfToday();
    const dateAt = function (offset) {
      return toISODate(addDays(today, offset));
    };

    const make = function (number, name, phone, email, street, city, state, zip, serviceKey, quantity, pickupOffset, pickupWindow, deliveryOffset, deliveryWindow, status, hoursAgo) {
      const service = SERVICES[serviceKey];
      const created = new Date(Date.now() - hoursAgo * 3600000).toISOString();
      return {
        id: 'seed-' + number,
        number: 'FF-' + number,
        status: status,
        createdAt: created,
        updatedAt: created,
        service: serviceKey,
        quantity: quantity,
        rate: service.rate,
        estimate: roundMoney(quantity * service.rate),
        pickupDate: dateAt(pickupOffset),
        pickupWindow: pickupWindow,
        deliveryDate: dateAt(deliveryOffset),
        deliveryWindow: deliveryWindow,
        customer: {
          name: name,
          phone: phone,
          email: email,
          street: street,
          apt: '',
          city: city,
          state: state,
          zip: zip,
          notes: ''
        }
      };
    };

    return [
      make(4820, 'Maya Thompson', '(816) 555-0142', 'maya.thompson@example.com', '2140 NE Vivion Rd', 'Gladstone', 'MO', '64118', 'washfold', 14, 0, '8:00 AM – 10:00 AM', 1, '8:00 AM – 10:00 AM', 'Washing', 5),
      make(4819, 'Daniel Okafor', '(816) 555-0188', 'daniel.okafor@example.com', '5812 N Oak Trafficway', 'Gladstone', 'MO', '64118', 'drycleaning', 4, 0, '10:00 AM – 12:00 PM', 2, '2:00 PM – 4:00 PM', 'Picked up', 9),
      make(4818, 'Priya Raman', '(816) 555-0116', 'priya.raman@example.com', '7201 N Broadway', 'Gladstone', 'MO', '64118', 'washfold', 18, 0, '4:00 PM – 6:00 PM', 1, '4:00 PM – 6:00 PM', 'Scheduled', 13),
      make(4817, 'Linda Carter', '(816) 555-0173', 'linda.carter@example.com', '3000 NE 72nd St', 'Gladstone', 'MO', '64119', 'washfold', 10, -1, '8:00 AM – 10:00 AM', 0, '8:00 AM – 10:00 AM', 'Out for delivery', 30),
      make(4816, 'Marcus Reed', '(816) 555-0129', 'marcus.reed@example.com', '6409 N Prospect Ave', 'Gladstone', 'MO', '64119', 'drycleaning', 3, -2, '2:00 PM – 4:00 PM', -1, '2:00 PM – 4:00 PM', 'Delivered', 52),
      make(4815, 'Sofia Alvarez', '(816) 555-0195', 'sofia.alvarez@example.com', '512 NE 64th St', 'Gladstone', 'MO', '64118', 'washfold', 16, -3, '10:00 AM – 12:00 PM', -2, '10:00 AM – 12:00 PM', 'Delivered', 77)
    ];
  }

  function initStore() {
    const stored = readStoredOrders();
    if (stored === null) {
      orders = buildSeedOrders();
      saveOrders();
    } else {
      orders = stored;
    }
  }

  function generateOrderId() {
    return 'ord_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function generateOrderNumber() {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const candidate = 'FF-' + Math.floor(1000 + Math.random() * 9000);
      if (!orders.some(function (order) { return order.number === candidate; })) {
        return candidate;
      }
    }
    return 'FF-' + String(Date.now()).slice(-5);
  }

  /* ------------------------------------------------------------------------
     App state & DOM references
     ------------------------------------------------------------------------ */

  let orders = [];
  let bookingStep = 1;
  let ownerFilter = 'All';
  let ownerSearch = '';
  let currentView = 'home';
  let currentOrderId = null;
  let toastTimer = null;

  const els = {};

  function cacheDom() {
    els.homeView = document.getElementById('homeView');
    els.ownerView = document.getElementById('ownerView');
    els.orderView = document.getElementById('orderView');

    els.form = document.getElementById('bookingForm');
    els.stepperItems = Array.prototype.slice.call(document.querySelectorAll('.stepper-item'));
    els.panels = Array.prototype.slice.call(document.querySelectorAll('.step-panel'));
    els.formAlert = document.getElementById('formAlert');
    els.serviceRadios = Array.prototype.slice.call(document.querySelectorAll('input[name="service"]'));

    els.washfoldQty = document.getElementById('washfoldQty');
    els.drycleaningQty = document.getElementById('drycleaningQty');
    els.washfoldQtyPanel = document.getElementById('washfoldQtyPanel');
    els.drycleaningQtyPanel = document.getElementById('drycleaningQtyPanel');

    els.pickupDate = document.getElementById('pickupDate');
    els.pickupWindow = document.getElementById('pickupWindow');
    els.deliveryDate = document.getElementById('deliveryDate');
    els.deliveryWindow = document.getElementById('deliveryWindow');
    els.deliveryHint = document.getElementById('deliveryHint');

    els.fullName = document.getElementById('fullName');
    els.phone = document.getElementById('phone');
    els.email = document.getElementById('email');
    els.street = document.getElementById('street');
    els.apt = document.getElementById('apt');
    els.city = document.getElementById('city');
    els.state = document.getElementById('state');
    els.zip = document.getElementById('zip');
    els.notes = document.getElementById('notes');

    els.summaryTotal = document.getElementById('summaryTotal');
    els.summaryCaption = document.getElementById('summaryCaption');
    els.summaryService = document.getElementById('summaryService');
    els.summaryPickupDay = document.getElementById('summaryPickupDay');
    els.summaryPickupTime = document.getElementById('summaryPickupTime');
    els.summaryDeliveryDay = document.getElementById('summaryDeliveryDay');
    els.summaryDeliveryTime = document.getElementById('summaryDeliveryTime');
    els.primaryActionLabel = document.getElementById('primaryActionLabel');
    els.backAction = document.getElementById('backAction');
    els.backActionLabel = document.getElementById('backActionLabel');

    els.ownerSummary = document.getElementById('ownerSummary');
    els.ownerStats = document.getElementById('ownerStats');
    els.ownerTabs = document.getElementById('ownerTabs');
    els.ownerOrders = document.getElementById('ownerOrders');
    els.ownerSearch = document.getElementById('ownerSearch');
    els.ordersHint = document.getElementById('ordersHint');
    els.resetDemoBtn = document.getElementById('resetDemoBtn');

    els.footerTrack = document.getElementById('footerTrack');
    els.footerYear = document.getElementById('footerYear');
    els.toast = document.getElementById('toast');
  }

  /* ------------------------------------------------------------------------
     Booking: dates, windows, service & estimate
     ------------------------------------------------------------------------ */

  function addTimeWindowOptions(select, placeholder) {
    select.innerHTML = '';
    select.add(new Option(placeholder, ''));
    TIME_WINDOWS.forEach(function (windowLabel) {
      select.add(new Option(windowLabel, windowLabel));
    });
  }

  function populatePickupDates() {
    const today = startOfToday();
    els.pickupDate.innerHTML = '';
    for (let offset = 0; offset < 14; offset += 1) {
      const iso = toISODate(addDays(today, offset));
      els.pickupDate.add(new Option(formatDay(iso), iso));
    }
  }

  function updateDeliveryHint() {
    const pickup = els.pickupDate.value;
    const delivery = els.deliveryDate.value;
    if (!pickup || !delivery) {
      els.deliveryHint.textContent = 'Earliest delivery is the day after pickup. You can choose up to 7 days later.';
      return;
    }
    const earliest = toISODate(addDays(parseISODate(pickup), 1));
    const latest = toISODate(addDays(parseISODate(pickup), 7));
    els.deliveryHint.textContent = 'Earliest delivery: ' + formatDay(earliest) + '. Choose any day up to ' + formatDay(latest) + '.';
  }

  function populateDeliveryDates() {
    const pickup = els.pickupDate.value || toISODate(addDays(startOfToday(), 1));
    const previous = els.deliveryDate.value;
    const earliest = addDays(parseISODate(pickup), 1);

    els.deliveryDate.innerHTML = '';
    for (let offset = 0; offset < 7; offset += 1) {
      const iso = toISODate(addDays(earliest, offset));
      els.deliveryDate.add(new Option(formatDay(iso), iso));
    }

    const values = Array.prototype.map.call(els.deliveryDate.options, function (option) { return option.value; });
    els.deliveryDate.value = previous && values.indexOf(previous) !== -1 ? previous : values[0];
    updateDeliveryHint();
  }

  function syncSelectPlaceholder(select) {
    select.classList.toggle('is-placeholder', !select.value);
  }

  function getActiveServiceKey() {
    const checked = els.form.querySelector('input[name="service"]:checked');
    return checked ? checked.value : 'washfold';
  }

  function getQtyInput(serviceKey) {
    return document.getElementById(SERVICES[serviceKey].qtyInputId);
  }

  function getEstimate() {
    const serviceKey = getActiveServiceKey();
    const service = SERVICES[serviceKey];
    const input = getQtyInput(serviceKey);
    if (!input) return null;
    const raw = input.value.trim();
    if (raw === '') return null;
    const quantity = Number(raw);
    if (!Number.isInteger(quantity) || quantity < service.min || quantity > service.max) return null;
    return {
      serviceKey: serviceKey,
      service: service,
      quantity: quantity,
      rate: service.rate,
      unit: service.unit,
      total: roundMoney(quantity * service.rate)
    };
  }

  function updateSummary() {
    const estimate = getEstimate();
    const activeKey = getActiveServiceKey();
    const activeService = SERVICES[activeKey];

    els.summaryService.textContent = activeService.label;

    if (estimate) {
      els.summaryTotal.textContent = formatMoney(estimate.total);
      els.summaryCaption.textContent = quantityText(estimate.quantity, estimate.unit) + ' × ' + formatMoney(estimate.rate) + ' / ' + estimate.unit;
    } else {
      els.summaryTotal.textContent = '—';
      els.summaryCaption.textContent = 'Enter a valid quantity to see your estimate.';
    }

    const pickupDay = els.pickupDate.value;
    const pickupTime = els.pickupWindow.value;
    els.summaryPickupDay.textContent = pickupDay ? formatDay(pickupDay) : 'Choose a day';
    els.summaryPickupTime.textContent = pickupTime || 'Choose a time window';
    els.summaryPickupTime.classList.toggle('is-missing', !pickupTime);

    const deliveryDay = els.deliveryDate.value;
    const deliveryTime = els.deliveryWindow.value;
    els.summaryDeliveryDay.textContent = deliveryDay ? formatDay(deliveryDay) : 'Choose a day';
    els.summaryDeliveryTime.textContent = deliveryTime || 'Choose a time window';
    els.summaryDeliveryTime.classList.toggle('is-missing', !deliveryTime);
  }

  function updateQtyPresets() {
    Object.keys(SERVICES).forEach(function (serviceKey) {
      const service = SERVICES[serviceKey];
      const input = getQtyInput(serviceKey);
      const panel = document.getElementById(service.panelId);
      if (!input || !panel) return;
      const current = Number(input.value);
      Array.prototype.forEach.call(panel.querySelectorAll('[data-qty-preset]'), function (chip) {
        const active = Number(chip.dataset.qtyPreset) === current;
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    });
  }

  function syncQtyPanels() {
    const activeKey = getActiveServiceKey();
    Object.keys(SERVICES).forEach(function (serviceKey) {
      const panel = document.getElementById(SERVICES[serviceKey].panelId);
      if (panel) panel.hidden = serviceKey !== activeKey;
    });
    updateSummary();
    updateQtyPresets();
  }

  function syncServiceUI() {
    clearError(els.washfoldQty);
    clearError(els.drycleaningQty);
    hideFormAlert();
    syncQtyPanels();
  }

  function adjustQty(targetId, delta) {
    const serviceKey = Object.keys(SERVICES).find(function (key) { return SERVICES[key].qtyInputId === targetId; });
    if (!serviceKey) return;
    const service = SERVICES[serviceKey];
    const input = getQtyInput(serviceKey);
    const raw = input.value.trim();
    const parsed = Number(raw);
    const current = raw === '' || !Number.isFinite(parsed) ? service.defaultValue : Math.trunc(parsed);
    const next = clamp(current + delta, service.min, service.max);
    input.value = String(next);
    clearError(input);
    hideFormAlert();
    updateSummary();
    updateQtyPresets();
  }

  function setQty(targetId, value) {
    const serviceKey = Object.keys(SERVICES).find(function (key) { return SERVICES[key].qtyInputId === targetId; });
    if (!serviceKey) return;
    const service = SERVICES[serviceKey];
    const input = getQtyInput(serviceKey);
    const next = clamp(Math.trunc(Number(value)), service.min, service.max);
    input.value = String(next);
    clearError(input);
    hideFormAlert();
    updateSummary();
    updateQtyPresets();
  }

  function scrollToElement(element, preferredBehavior) {
    if (!element) return;
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 12;
    const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top: top, behavior: motion(preferredBehavior || 'smooth') });
  }

  function updateBookingChrome(options) {
    const settings = options || {};
    const shouldScroll = Boolean(settings.scroll);
    const shouldFocus = Boolean(settings.focus);

    els.panels.forEach(function (panel) {
      panel.hidden = Number(panel.dataset.panel) !== bookingStep;
    });

    els.stepperItems.forEach(function (item) {
      const stepNumber = Number(item.dataset.step);
      item.classList.toggle('is-current', stepNumber === bookingStep);
      item.classList.toggle('is-done', stepNumber < bookingStep);
      if (stepNumber === bookingStep) {
        item.setAttribute('aria-current', 'step');
      } else {
        item.removeAttribute('aria-current');
      }
    });

    const primaryLabels = {
      1: 'Continue to schedule',
      2: 'Continue to address',
      3: 'Place pickup order'
    };
    const backLabels = {
      2: 'Back to service',
      3: 'Back to schedule'
    };

    els.primaryActionLabel.textContent = primaryLabels[bookingStep];
    els.backAction.hidden = bookingStep === 1;
    els.backActionLabel.textContent = backLabels[bookingStep] || 'Back';

    updateSummary();

    const activePanel = els.form.querySelector('.step-panel[data-panel="' + bookingStep + '"]');
    const title = activePanel ? activePanel.querySelector('.step-title') : null;

    if (shouldScroll) {
      requestAnimationFrame(function () {
        scrollToElement(els.form, 'smooth');
        if (shouldFocus && title) title.focus({ preventScroll: true });
      });
    } else if (shouldFocus && title) {
      title.focus({ preventScroll: true });
    }
  }

  function goToStep(step, options) {
    const settings = options || {};
    hideFormAlert();
    bookingStep = clamp(step, 1, 3);
    updateBookingChrome({
      scroll: settings.scroll !== false,
      focus: true
    });
  }

  function resetBookingForm() {
    els.form.reset();
    els.washfoldQty.value = String(SERVICES.washfold.defaultValue);
    els.drycleaningQty.value = String(SERVICES.drycleaning.defaultValue);
    els.pickupDate.value = toISODate(addDays(startOfToday(), 1));
    populateDeliveryDates();
    els.pickupWindow.value = '';
    els.deliveryWindow.value = '';
    syncSelectPlaceholder(els.pickupWindow);
    syncSelectPlaceholder(els.deliveryWindow);
    clearAllErrors();
    hideFormAlert();
    bookingStep = 1;
    updateBookingChrome({ scroll: false, focus: false });
  }

  function initBooking() {
    addTimeWindowOptions(els.pickupWindow, 'Choose a time window');
    addTimeWindowOptions(els.deliveryWindow, 'Choose a time window');
    populatePickupDates();
    els.pickupDate.value = toISODate(addDays(startOfToday(), 1));
    populateDeliveryDates();
    resetBookingForm();
  }

  /* ------------------------------------------------------------------------
     Booking: validation & order creation
     ------------------------------------------------------------------------ */

  function setError(field, message) {
    if (!field) return;
    field.setAttribute('aria-invalid', 'true');
    const errorEl = document.getElementById(field.id + 'Error');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    }
  }

  function clearError(field) {
    if (!field || !field.removeAttribute) return;
    field.removeAttribute('aria-invalid');
    const errorEl = document.getElementById(field.id + 'Error');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  }

  function clearAllErrors() {
    Array.prototype.forEach.call(els.form.querySelectorAll('[aria-invalid="true"]'), function (field) {
      clearError(field);
    });
  }

  function showFormAlert(message) {
    els.formAlert.textContent = message;
    els.formAlert.hidden = false;
  }

  function hideFormAlert() {
    els.formAlert.hidden = true;
    els.formAlert.textContent = '';
  }

  function failField(field, message) {
    setError(field, message);
    showFormAlert(message);
    if (field && typeof field.focus === 'function') field.focus();
    return false;
  }

  function validateStep(step) {
    hideFormAlert();

    if (step === 1) {
      const serviceKey = getActiveServiceKey();
      const service = SERVICES[serviceKey];
      const input = getQtyInput(serviceKey);
      const raw = input.value.trim();
      const quantity = Number(raw);
      const valid = raw !== '' && Number.isInteger(quantity) && quantity >= service.min && quantity <= service.max;
      if (!valid) {
        const message = 'Enter a whole number from ' + service.min + ' to ' + service.max + ' ' + service.unitWord + '.';
        setError(input, message);
        showFormAlert(message);
        input.focus();
        return false;
      }
      return true;
    }

    if (step === 2) {
      if (!els.pickupDate.value) return failField(els.pickupDate, 'Choose a pickup day.');
      if (!els.pickupWindow.value) return failField(els.pickupWindow, 'Choose a pickup time window.');
      if (!els.deliveryDate.value) return failField(els.deliveryDate, 'Choose a delivery day.');

      const earliest = addDays(parseISODate(els.pickupDate.value), 1);
      if (parseISODate(els.deliveryDate.value).getTime() < earliest.getTime()) {
        return failField(els.deliveryDate, 'Choose a delivery day after your pickup day.');
      }

      if (!els.deliveryWindow.value) return failField(els.deliveryWindow, 'Choose a delivery time window.');
      return true;
    }

    const name = els.fullName.value.trim();
    if (name.length < 2) return failField(els.fullName, 'Enter your full name.');

    const phoneDigits = els.phone.value.replace(/\D/g, '');
    const phoneValid = phoneDigits.length === 10 || (phoneDigits.length === 11 && phoneDigits.charAt(0) === '1');
    if (!phoneValid) return failField(els.phone, 'Enter a 10-digit phone number.');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(els.email.value.trim())) {
      return failField(els.email, 'Enter a valid email address.');
    }
    if (els.street.value.trim().length < 4) return failField(els.street, 'Enter your street address.');
    if (els.city.value.trim().length < 2) return failField(els.city, 'Enter your city.');
    if (!/^[A-Za-z]{2}$/.test(els.state.value.trim())) return failField(els.state, 'Use a 2-letter state code, like MO.');
    if (!/^\d{5}$/.test(els.zip.value.trim())) return failField(els.zip, 'Enter a 5-digit ZIP code.');

    return true;
  }

  function handleSubmit(event) {
    if (event) event.preventDefault();

    if (bookingStep < 3) {
      if (!validateStep(bookingStep)) return;
      goToStep(bookingStep + 1);
      return;
    }

    for (let step = 1; step <= 2; step += 1) {
      if (!validateStep(step)) {
        goToStep(step, { scroll: true });
        validateStep(step);
        return;
      }
    }

    if (!validateStep(3)) return;
    placeOrder();
  }

  function placeOrder() {
    const estimate = getEstimate();
    if (!estimate) return;

    const order = {
      id: generateOrderId(),
      number: generateOrderNumber(),
      status: 'Scheduled',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      service: estimate.serviceKey,
      quantity: estimate.quantity,
      rate: estimate.rate,
      estimate: estimate.total,
      pickupDate: els.pickupDate.value,
      pickupWindow: els.pickupWindow.value,
      deliveryDate: els.deliveryDate.value,
      deliveryWindow: els.deliveryWindow.value,
      customer: {
        name: els.fullName.value.trim(),
        phone: formatPhone(els.phone.value),
        email: els.email.value.trim(),
        street: els.street.value.trim(),
        apt: els.apt.value.trim(),
        city: els.city.value.trim(),
        state: els.state.value.trim().toUpperCase(),
        zip: els.zip.value.trim(),
        notes: els.notes.value.trim()
      }
    };

    orders.unshift(order);
    const saved = saveOrders();
    writeStore(LATEST_KEY, order.id);

    resetBookingForm();
    updateFooterTrack();

    if (!saved) {
      showToast('Order placed for this session only. Browser storage is blocked.');
    }

    window.location.hash = '#/order/' + encodeURIComponent(order.id);
  }

  /* ------------------------------------------------------------------------
     Owner dashboard
     ------------------------------------------------------------------------ */

  function getStatusCounts() {
    const counts = { All: orders.length };
    STATUSES.forEach(function (status) { counts[status] = 0; });
    orders.forEach(function (order) {
      counts[order.status] = (counts[order.status] || 0) + 1;
    });
    return counts;
  }

  function statusPill(status) {
    return '<span class="status-pill status-' + statusSlug(status) + '"><span class="status-dot" aria-hidden="true"></span>' + escapeHTML(status) + '</span>';
  }

  function statCardHTML(options) {
    return '' +
      '<div class="stat-card' + (options.tone === 'green' ? ' is-green' : '') + '">' +
        '<span class="stat-icon" aria-hidden="true"><svg><use href="#' + options.icon + '"/></svg></span>' +
        '<div>' +
          '<p class="stat-label">' + escapeHTML(options.label) + '</p>' +
          '<p class="stat-value">' + escapeHTML(options.value) + '</p>' +
          '<p class="stat-sub">' + escapeHTML(options.sub) + '</p>' +
        '</div>' +
      '</div>';
  }

  function orderRowHTML(order) {
    const service = SERVICES[order.service];
    const action = NEXT_ACTION[order.status];
    const actionHTML = action
      ? '<button type="button" class="btn-advance" data-advance="' + escapeHTML(order.id) + '" aria-label="' + escapeHTML(action + ' for order ' + order.number) + '">' +
          escapeHTML(action) +
          ' <svg aria-hidden="true"><use href="#i-arrow-right"/></svg>' +
        '</button>'
      : '<span class="delivered-note"><svg aria-hidden="true"><use href="#i-check"/></svg> Order complete</span>';

    return '' +
      '<article class="order-row" data-order-id="' + escapeHTML(order.id) + '">' +
        '<div class="cell cell-customer" data-label="Order">' +
          '<div class="cell-body">' +
            '<span class="order-number">' + escapeHTML(order.number) + '</span>' +
            '<p class="customer-name">' + escapeHTML(order.customer.name) + '</p>' +
            '<p class="cell-sub">' + escapeHTML(formatPhone(order.customer.phone)) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="cell cell-service" data-label="Service">' +
          '<div class="cell-body">' +
            '<p class="cell-main">' + escapeHTML(service.label) + '</p>' +
            '<p class="cell-sub">' + escapeHTML(quantityText(order.quantity, service.unit)) + ' · ' + formatMoney(order.rate) + '/' + escapeHTML(service.unit) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="cell cell-pickup" data-label="Pickup">' +
          '<div class="cell-body">' +
            '<p class="cell-main">' + formatDay(order.pickupDate) + '</p>' +
            '<p class="cell-sub">' + escapeHTML(order.pickupWindow) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="cell cell-delivery" data-label="Delivery">' +
          '<div class="cell-body">' +
            '<p class="cell-main">' + formatDay(order.deliveryDate) + '</p>' +
            '<p class="cell-sub">' + escapeHTML(order.deliveryWindow) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="cell cell-total" data-label="Estimate">' +
          '<div class="cell-body">' +
            '<p class="cell-main">' + formatMoney(order.estimate) + '</p>' +
            '<p class="cell-sub">estimated</p>' +
          '</div>' +
        '</div>' +
        '<div class="cell cell-status" data-label="Status">' +
          statusPill(order.status) +
          actionHTML +
        '</div>' +
      '</article>';
  }

  function emptyStateHTML() {
    const hasFilter = ownerFilter !== 'All' || ownerSearch.trim() !== '';
    if (hasFilter) {
      return '' +
        '<div class="empty-state">' +
          '<span class="empty-icon" aria-hidden="true"><svg><use href="#i-search"/></svg></span>' +
          '<h3>No matching orders</h3>' +
          '<p>Try a different status or search term.</p>' +
          '<button type="button" class="btn btn-green btn-sm" data-clear-filters>Clear filters</button>' +
        '</div>';
    }
    return '' +
      '<div class="empty-state">' +
        '<span class="empty-icon" aria-hidden="true"><svg><use href="#i-basket"/></svg></span>' +
        '<h3>No orders yet</h3>' +
        '<p>Customer bookings will show up here as soon as they are placed.</p>' +
        '<a href="#/book" class="btn btn-green btn-sm" data-scroll="booking">Open booking page</a>' +
      '</div>';
  }

  function renderOwner() {
    const counts = getStatusCounts();
    const activeCount = counts['Scheduled'] + counts['Picked up'] + counts['Washing'] + counts['Out for delivery'];
    const deliveredCount = counts['Delivered'];
    const revenue = orders.reduce(function (sum, order) { return sum + (Number(order.estimate) || 0); }, 0);

    els.ownerSummary.textContent = activeCount === 0
      ? 'All caught up. No active orders right now. ' + deliveredCount + ' delivered so far.'
      : activeCount + ' active order' + (activeCount === 1 ? '' : 's') + ' on the board. ' + deliveredCount + ' delivered so far.';

    els.ownerStats.innerHTML = [
      statCardHTML({ label: 'Total orders', value: String(orders.length), sub: 'All time', icon: 'i-orders', tone: 'gold' }),
      statCardHTML({ label: 'In progress', value: String(activeCount), sub: 'Not delivered yet', icon: 'i-waves', tone: 'green' }),
      statCardHTML({ label: 'Out for delivery', value: String(counts['Out for delivery']), sub: 'On the road now', icon: 'i-truck', tone: 'gold' }),
      statCardHTML({ label: 'Estimated revenue', value: formatMoney(revenue), sub: 'All orders', icon: 'i-wallet', tone: 'green' })
    ].join('');

    const tabScroll = els.ownerTabs.scrollLeft;
    els.ownerTabs.innerHTML = ['All'].concat(STATUSES).map(function (tab) {
      const selected = ownerFilter === tab;
      return '<button type="button" role="tab" aria-selected="' + (selected ? 'true' : 'false') + '" class="filter-tab' + (selected ? ' is-active' : '') + '" data-filter="' + escapeHTML(tab) + '">' +
        escapeHTML(tab) + ' <span class="filter-count">' + (counts[tab] || 0) + '</span>' +
      '</button>';
    }).join('');
    els.ownerTabs.scrollLeft = tabScroll;

    const sorted = orders.slice().sort(function (a, b) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    const query = ownerSearch.trim().toLowerCase();

    const filtered = sorted.filter(function (order) {
      if (ownerFilter !== 'All' && order.status !== ownerFilter) return false;
      if (!query) return true;
      const haystack = [
        order.number,
        order.customer.name,
        order.customer.phone,
        SERVICES[order.service].label,
        order.customer.city,
        order.customer.zip,
        order.customer.street
      ].join(' ').toLowerCase();
      return haystack.indexOf(query) !== -1;
    });

    els.ownerOrders.innerHTML = filtered.length ? filtered.map(orderRowHTML).join('') : emptyStateHTML();

    if (!filtered.length) {
      els.ordersHint.textContent = '';
    } else {
      const countCopy = filtered.length === orders.length
        ? 'Showing all ' + orders.length + ' order' + (orders.length === 1 ? '' : 's') + '.'
        : 'Showing ' + filtered.length + ' of ' + orders.length + ' orders.';
      els.ordersHint.textContent = countCopy + ' Use the gold button to move each order to its next status. Updates save in this browser.';
    }
  }

  function advanceOrder(orderId) {
    const order = orders.find(function (item) { return item.id === orderId; });
    if (!order) return;

    const currentIndex = STATUSES.indexOf(order.status);
    if (currentIndex < 0 || currentIndex >= STATUSES.length - 1) return;

    order.status = STATUSES[currentIndex + 1];
    order.updatedAt = new Date().toISOString();
    const saved = saveOrders();

    renderOwner();
    showToast(saved
      ? order.number + ' is now ' + order.status.toLowerCase() + '.'
      : 'Status updated for this session only.');
  }

  function resetDemoData() {
    const confirmed = window.confirm('Reset all orders to the original demo data? This removes any orders placed in this browser.');
    if (!confirmed) return;

    orders = buildSeedOrders();
    const saved = saveOrders();
    ownerFilter = 'All';
    ownerSearch = '';
    els.ownerSearch.value = '';
    renderOwner();
    updateFooterTrack();
    showToast(saved ? 'Demo orders restored.' : 'Demo orders restored for this session only.');
  }

  /* ------------------------------------------------------------------------
     Order confirmation / tracking view
     ------------------------------------------------------------------------ */

  function trackStepsHTML(currentIndex) {
    return STATUSES.map(function (status, index) {
      const done = index < currentIndex;
      const current = index === currentIndex;
      const classes = 'track-step' + (done ? ' is-done' : '') + (current ? ' is-current' : '');
      const marker = done
        ? '<svg aria-hidden="true"><use href="#i-check"/></svg>'
        : String(index + 1);
      return '<li class="' + classes + '"' + (current ? ' aria-current="step"' : '') + '>' +
        '<span class="track-dot">' + marker + '</span>' +
        '<span class="track-label">' + escapeHTML(status) + '</span>' +
      '</li>';
    }).join('');
  }

  function renderOrder(orderId) {
    const order = orders.find(function (item) { return item.id === orderId; });

    if (!order) {
      els.orderView.innerHTML = '' +
        '<div class="container order-container">' +
          '<a href="#/" class="order-back"><svg aria-hidden="true"><use href="#i-arrow-left"/></svg> Back to FreshFold</a>' +
          '<div class="order-missing">' +
            '<h1>We could not find that order.</h1>' +
            '<p>It may have been removed when the demo data was reset. You can book a new pickup in about a minute.</p>' +
            '<a href="#/book" class="btn btn-gold" data-scroll="booking">Book a pickup <svg aria-hidden="true"><use href="#i-arrow-right"/></svg></a>' +
          '</div>' +
        '</div>';
      return;
    }

    const service = SERVICES[order.service];
    const currentIndex = Math.max(0, STATUSES.indexOf(order.status));
    const firstName = order.customer.name.trim().split(/\s+/)[0] || 'there';
    const addressLine1 = order.customer.street + (order.customer.apt ? ', ' + order.customer.apt : '');
    const addressLine2 = order.customer.city + ', ' + order.customer.state + ' ' + order.customer.zip;
    const finalPriceNote = order.service === 'washfold'
      ? 'No payment was taken today. Final price is confirmed when we weigh your bag at pickup.'
      : 'No payment was taken today. Final price is confirmed when we count your items at pickup.';

    els.orderView.innerHTML = '' +
      '<div class="container order-container">' +
        '<a href="#/" class="order-back"><svg aria-hidden="true"><use href="#i-arrow-left"/></svg> Back to FreshFold</a>' +
        '<article class="confirm-card">' +
          '<header class="confirm-head">' +
            '<span class="confirm-check" aria-hidden="true"><svg><use href="#i-check"/></svg></span>' +
            '<p class="eyebrow">Pickup booked</p>' +
            '<h1>You&rsquo;re all set, ' + escapeHTML(firstName) + '.</h1>' +
            '<p class="confirm-lede">We&rsquo;ll text <strong>' + escapeHTML(formatPhone(order.customer.phone)) + '</strong> when your driver is on the way. Keep your order number handy.</p>' +
            '<div class="confirm-meta">' +
              '<span class="order-number order-number-lg">' + escapeHTML(order.number) + '</span>' +
              '<span class="confirm-est">Estimated total <strong>' + formatMoney(order.estimate) + '</strong></span>' +
            '</div>' +
          '</header>' +

          '<section class="track-panel" aria-labelledby="trackTitle">' +
            '<div class="track-head">' +
              '<h2 id="trackTitle">Order status</h2>' +
              statusPill(order.status) +
            '</div>' +
            '<ol class="tracker" aria-label="Order progress">' + trackStepsHTML(currentIndex) + '</ol>' +
            '<p class="track-note">' + escapeHTML(TRACK_NOTES[order.status] || '') + '</p>' +
          '</section>' +

          '<div class="confirm-grid">' +
            '<section class="confirm-block">' +
              '<div class="confirm-block-head">' +
                '<span class="confirm-block-icon" aria-hidden="true"><svg><use href="#i-basket"/></svg></span>' +
                '<h3>Pickup</h3>' +
              '</div>' +
              '<p class="confirm-day">' + formatLongDay(order.pickupDate) + '</p>' +
              '<p class="confirm-time">' + escapeHTML(order.pickupWindow) + '</p>' +
              '<p class="confirm-address">' + escapeHTML(addressLine1) + '<br>' + escapeHTML(addressLine2) + '</p>' +
            '</section>' +
            '<section class="confirm-block is-delivery">' +
              '<div class="confirm-block-head">' +
                '<span class="confirm-block-icon" aria-hidden="true"><svg><use href="#i-truck"/></svg></span>' +
                '<h3>Delivery</h3>' +
              '</div>' +
              '<p class="confirm-day">' + formatLongDay(order.deliveryDate) + '</p>' +
              '<p class="confirm-time">' + escapeHTML(order.deliveryWindow) + '</p>' +
              '<p class="confirm-address">' + escapeHTML(addressLine1) + '<br>' + escapeHTML(addressLine2) + '</p>' +
            '</section>' +
          '</div>' +

          '<section class="confirm-summary" aria-labelledby="summaryTitle">' +
            '<h3 id="summaryTitle">Order summary</h3>' +
            '<div class="receipt-row">' +
              '<span>' + escapeHTML(service.label) + ' · ' + escapeHTML(quantityText(order.quantity, service.unit)) + ' × ' + formatMoney(order.rate) + '/' + escapeHTML(service.unit) + '</span>' +
              '<strong>' + formatMoney(order.estimate) + '</strong>' +
            '</div>' +
            '<div class="receipt-row"><span>Pickup &amp; delivery</span><span>Free</span></div>' +
            '<div class="receipt-row receipt-total"><span>Estimated total</span><strong>' + formatMoney(order.estimate) + '</strong></div>' +
            '<p class="receipt-note">' + escapeHTML(finalPriceNote) + '</p>' +
          '</section>' +

          '<div class="confirm-actions">' +
            '<a href="#/book" class="btn btn-gold" data-scroll="booking">Book another pickup <svg aria-hidden="true"><use href="#i-arrow-right"/></svg></a>' +
            '<a href="#/owner" class="btn btn-outline-green">View owner dashboard <svg aria-hidden="true"><use href="#i-arrow-right"/></svg></a>' +
          '</div>' +
        '</article>' +
      '</div>';
  }

  /* ------------------------------------------------------------------------
     Routing, footer, toast
     ------------------------------------------------------------------------ */

  function handleRoute() {
    const hash = window.location.hash || '#/';
    let view = 'home';
    let orderId = null;
    let scrollTargetId = null;

    if (hash.indexOf('#/owner') === 0) {
      view = 'owner';
    } else if (hash.indexOf('#/order/') === 0) {
      view = 'order';
      orderId = decodeURIComponent(hash.slice('#/order/'.length));
    } else if (hash === '#/book') {
      scrollTargetId = 'booking';
    } else if (hash === '#/how-it-works') {
      scrollTargetId = 'how-it-works';
    }

    currentView = view;
    currentOrderId = view === 'order' ? orderId : null;

    els.homeView.hidden = view !== 'home';
    els.ownerView.hidden = view !== 'owner';
    els.orderView.hidden = view !== 'order';
    document.body.dataset.view = view;

    if (view === 'owner') renderOwner();
    if (view === 'order') renderOrder(currentOrderId);

    if (view === 'home' && scrollTargetId) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          scrollToElement(document.getElementById(scrollTargetId), 'auto');
        });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function updateFooterTrack() {
    const latestId = readStore(LATEST_KEY);
    const exists = Boolean(latestId) && orders.some(function (order) { return order.id === latestId; });
    if (exists) {
      els.footerTrack.href = '#/order/' + encodeURIComponent(latestId);
      els.footerTrack.hidden = false;
    } else {
      els.footerTrack.href = '#/';
      els.footerTrack.hidden = true;
    }
  }

  function showToast(message) {
    if (!els.toast) return;
    window.clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, 2800);
  }

  /* ------------------------------------------------------------------------
     Events
     ------------------------------------------------------------------------ */

  function bindEvents() {
    window.addEventListener('hashchange', handleRoute);

    window.addEventListener('storage', function (event) {
      if (event.key !== STORAGE_KEY) return;
      const fresh = readStoredOrders();
      if (fresh === null) return;
      orders = fresh;
      updateFooterTrack();
      if (currentView === 'owner') renderOwner();
      if (currentView === 'order' && currentOrderId) renderOrder(currentOrderId);
    });

    document.addEventListener('click', function (event) {
      const brand = event.target.closest('.brand');
      if (brand) {
        const atHomeTop = currentView === 'home' && (window.location.hash === '' || window.location.hash === '#/' || window.location.hash === '#');
        if (atHomeTop) {
          event.preventDefault();
          window.scrollTo({ top: 0, behavior: motion('smooth') });
        }
        return;
      }

      const scrollLink = event.target.closest('[data-scroll]');
      if (!scrollLink) return;
      const targetId = scrollLink.dataset.scroll;

      if (currentView === 'home') {
        event.preventDefault();
        scrollToElement(document.getElementById(targetId), 'smooth');
        const nextHash = targetId === 'booking' ? '#/book' : '#/how-it-works';
        try {
          window.history.replaceState(null, '', nextHash);
        } catch (error) {
          /* replaceState can fail on some file:// setups; scrolling still works. */
        }
      } else {
        event.preventDefault();
        window.location.hash = targetId === 'booking' ? '#/book' : '#/how-it-works';
      }
    });

    els.form.addEventListener('submit', handleSubmit);

    els.form.addEventListener('input', function (event) {
      const target = event.target;

      if (target.id === 'state') {
        target.value = target.value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2);
      }
      if (target.id === 'zip') {
        target.value = target.value.replace(/\D/g, '').slice(0, 5);
      }

      if (target.id) clearError(target);
      hideFormAlert();

      if (target.id === 'washfoldQty' || target.id === 'drycleaningQty') {
        updateSummary();
        updateQtyPresets();
      }
    });

    els.form.addEventListener('change', function (event) {
      const target = event.target;

      if (target.name === 'service') {
        syncServiceUI();
        return;
      }

      if (target.id === 'pickupDate') {
        populateDeliveryDates();
        clearError(els.deliveryDate);
      }

      if (target.id === 'pickupDate' || target.id === 'pickupWindow' || target.id === 'deliveryDate' || target.id === 'deliveryWindow') {
        syncSelectPlaceholder(target);
        if (target.id === 'pickupDate' || target.id === 'deliveryDate') updateDeliveryHint();
        updateSummary();
      }
    });

    els.form.addEventListener('click', function (event) {
      const stepButton = event.target.closest('[data-qty-step]');
      if (stepButton) {
        adjustQty(stepButton.dataset.qtyTarget, Number(stepButton.dataset.qtyStep));
        return;
      }

      const presetButton = event.target.closest('[data-qty-preset]');
      if (presetButton) {
        setQty(presetButton.dataset.qtyTarget, presetButton.dataset.qtyPreset);
      }
    });

    els.backAction.addEventListener('click', function () {
      if (bookingStep > 1) goToStep(bookingStep - 1);
    });

    els.phone.addEventListener('blur', function () {
      const trimmed = els.phone.value.trim();
      if (!trimmed) return;
      els.phone.value = formatPhone(trimmed);
    });

    els.ownerView.addEventListener('click', function (event) {
      const advanceButton = event.target.closest('[data-advance]');
      if (advanceButton) {
        advanceOrder(advanceButton.dataset.advance);
        return;
      }

      const filterButton = event.target.closest('[data-filter]');
      if (filterButton) {
        ownerFilter = filterButton.dataset.filter;
        renderOwner();
        return;
      }

      const clearButton = event.target.closest('[data-clear-filters]');
      if (clearButton) {
        ownerFilter = 'All';
        ownerSearch = '';
        els.ownerSearch.value = '';
        renderOwner();
      }
    });

    els.ownerSearch.addEventListener('input', function () {
      ownerSearch = els.ownerSearch.value;
      renderOwner();
    });

    els.resetDemoBtn.addEventListener('click', resetDemoData);
  }

  /* ------------------------------------------------------------------------
     Start
     ------------------------------------------------------------------------ */

  function init() {
    initStore();
    cacheDom();
    initBooking();
    bindEvents();
    els.footerYear.textContent = String(new Date().getFullYear());
    updateFooterTrack();
    handleRoute();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
