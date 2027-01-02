/* Mobetta Site Builder — marks today's row in the hours table. External file so the site policy allows it. */
(function(){try{var d=(new Date().getDay()+6)%7;var r=document.querySelector('.hrow[data-day="'+d+'"]');if(r)r.classList.add('today');}catch(e){}})();
