/**
 * Celestial Date Picker (Linux/Web Compliant).
 * Eliminates WebKitGTK / Wayland native popover grab issues.
 */

        // ==========================================
        // CELESTIAL DATE PICKER (LINUX/WEB COMPLIANT)
        // Eliminates WebKitGTK / Wayland native popover grab issue
        // ==========================================
        let activeDatePickerInput = null;
        let cdpViewYear = new Date().getFullYear();
        let cdpViewMonth = new Date().getMonth();
        let cdpSelectedYear = null;
        let cdpSelectedMonth = null;
        let cdpSelectedDay = null;

        const MONTH_NAMES = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];

        function isCelestialDatePickerOpen() {
            const el = document.getElementById('celestial-datepicker-popup');
            return el && !el.classList.contains('hidden');
        }

        function closeCelestialDatePicker() {
            const popup = document.getElementById('celestial-datepicker-popup');
            if (popup) popup.classList.add('hidden');
            activeDatePickerInput = null;
        }

        function positionCelestialDatePicker(targetInput) {
            const popup = document.getElementById('celestial-datepicker-popup');
            if (!popup || !targetInput) return;

            const rect = targetInput.getBoundingClientRect();
            const popupWidth = 260;
            const popupHeight = 280;

            let left = rect.left;
            if (left + popupWidth > window.innerWidth - 12) {
                left = window.innerWidth - popupWidth - 12;
            }
            if (left < 12) left = 12;

            let top = rect.bottom + 6;
            if (top + popupHeight > window.innerHeight - 12) {
                top = rect.top - popupHeight - 6;
            }
            if (top < 12) top = 12;

            popup.style.left = `${Math.round(left)}px`;
            popup.style.top = `${Math.round(top)}px`;
        }

        function openCelestialDatePicker(inputId, event) {
            if (event) {
                if (typeof event.stopPropagation === 'function') event.stopPropagation();
            }
            const input = document.getElementById(inputId);
            if (!input) return;

            const popup = document.getElementById('celestial-datepicker-popup');
            if (!popup) return;

            // If already open on the same input, toggle it closed
            if (activeDatePickerInput === input && !popup.classList.contains('hidden')) {
                closeCelestialDatePicker();
                return;
            }

            activeDatePickerInput = input;

            // Parse existing value if valid YYYY-MM-DD
            const val = (input.value || '').trim();
            const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val);
            if (dateMatch) {
                cdpSelectedYear = parseInt(dateMatch[1], 10);
                cdpSelectedMonth = parseInt(dateMatch[2], 10) - 1;
                cdpSelectedDay = parseInt(dateMatch[3], 10);
                cdpViewYear = cdpSelectedYear;
                cdpViewMonth = cdpSelectedMonth;
            } else {
                cdpSelectedYear = null;
                cdpSelectedMonth = null;
                cdpSelectedDay = null;
                const now = new Date();
                cdpViewYear = now.getFullYear();
                cdpViewMonth = now.getMonth();
            }

            renderCelestialDatePicker();
            positionCelestialDatePicker(input);
            popup.classList.remove('hidden');
        }

        function renderCelestialDatePicker() {
            const popup = document.getElementById('celestial-datepicker-popup');
            if (!popup) return;

            const label = document.getElementById('cdp-month-year-label');
            if (label) {
                label.innerText = `${MONTH_NAMES[cdpViewMonth]} ${cdpViewYear}`;
            }

            const grid = document.getElementById('cdp-days-grid');
            if (!grid) return;
            grid.innerHTML = '';

            const firstDayOfWeek = new Date(cdpViewYear, cdpViewMonth, 1).getDay();
            const daysInMonth = new Date(cdpViewYear, cdpViewMonth + 1, 0).getDate();
            const daysInPrevMonth = new Date(cdpViewYear, cdpViewMonth, 0).getDate();

            const today = new Date();
            const isCurrentMonthToday = (today.getFullYear() === cdpViewYear && today.getMonth() === cdpViewMonth);
            const todayDay = today.getDate();

            // Previous month tail days
            for (let i = firstDayOfWeek - 1; i >= 0; i--) {
                const dayNum = daysInPrevMonth - i;
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'w-7 h-7 flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-400 text-xs transition-colors';
                btn.innerText = dayNum;
                btn.onclick = (e) => {
                    e.stopPropagation();
                    let prevMonth = cdpViewMonth - 1;
                    let prevYear = cdpViewYear;
                    if (prevMonth < 0) { prevMonth = 11; prevYear--; }
                    selectCelestialDate(prevYear, prevMonth, dayNum);
                };
                grid.appendChild(btn);
            }

            // Current month days
            for (let d = 1; d <= daysInMonth; d++) {
                const btn = document.createElement('button');
                btn.type = 'button';
                const isSelected = (cdpSelectedYear === cdpViewYear && cdpSelectedMonth === cdpViewMonth && cdpSelectedDay === d);
                const isToday = isCurrentMonthToday && (todayDay === d);

                let classes = 'w-7 h-7 flex items-center justify-center rounded-lg text-xs font-medium transition-all ';
                if (isSelected) {
                    classes += 'bg-sky-500 text-slate-950 font-bold shadow-sm shadow-sky-500/50 scale-105';
                } else if (isToday) {
                    classes += 'border border-sky-400/70 text-sky-300 hover:bg-sky-500/20';
                } else {
                    classes += 'text-slate-200 hover:bg-sky-500/20 hover:text-sky-300';
                }

                btn.className = classes;
                btn.innerText = d;
                const targetDay = d;
                btn.onclick = (e) => {
                    e.stopPropagation();
                    selectCelestialDate(cdpViewYear, cdpViewMonth, targetDay);
                };
                grid.appendChild(btn);
            }

            // Next month fill days
            const totalCells = firstDayOfWeek + daysInMonth;
            const remainingCells = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
            for (let n = 1; n <= remainingCells; n++) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'w-7 h-7 flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-400 text-xs transition-colors';
                btn.innerText = n;
                const nextDay = n;
                btn.onclick = (e) => {
                    e.stopPropagation();
                    let nextMonth = cdpViewMonth + 1;
                    let nextYear = cdpViewYear;
                    if (nextMonth > 11) { nextMonth = 0; nextYear++; }
                    selectCelestialDate(nextYear, nextMonth, nextDay);
                };
                grid.appendChild(btn);
            }
        }

        function selectCelestialDate(year, month, day) {
            if (!activeDatePickerInput) return;
            const yStr = String(year).padStart(4, '0');
            const mStr = String(month + 1).padStart(2, '0');
            const dStr = String(day).padStart(2, '0');
            const dateVal = `${yStr}-${mStr}-${dStr}`;

            activeDatePickerInput.value = dateVal;
            activeDatePickerInput.dispatchEvent(new Event('input', { bubbles: true }));
            activeDatePickerInput.dispatchEvent(new Event('change', { bubbles: true }));
            closeCelestialDatePicker();
        }

        function initCelestialDatePickerEvents() {
            const prevBtn = document.getElementById('cdp-prev-month');
            const nextBtn = document.getElementById('cdp-next-month');
            const todayBtn = document.getElementById('cdp-btn-today');
            const clearBtn = document.getElementById('cdp-btn-clear');
            const closeBtn = document.getElementById('cdp-btn-close');

            if (prevBtn) {
                prevBtn.onclick = (e) => {
                    e.stopPropagation();
                    cdpViewMonth--;
                    if (cdpViewMonth < 0) { cdpViewMonth = 11; cdpViewYear--; }
                    renderCelestialDatePicker();
                };
            }
            if (nextBtn) {
                nextBtn.onclick = (e) => {
                    e.stopPropagation();
                    cdpViewMonth++;
                    if (cdpViewMonth > 11) { cdpViewMonth = 0; cdpViewYear++; }
                    renderCelestialDatePicker();
                };
            }
            if (todayBtn) {
                todayBtn.onclick = (e) => {
                    e.stopPropagation();
                    const now = new Date();
                    selectCelestialDate(now.getFullYear(), now.getMonth(), now.getDate());
                };
            }
            if (clearBtn) {
                clearBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (activeDatePickerInput) {
                        activeDatePickerInput.value = '';
                        activeDatePickerInput.dispatchEvent(new Event('input', { bubbles: true }));
                        activeDatePickerInput.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    closeCelestialDatePicker();
                };
            }
            if (closeBtn) {
                closeBtn.onclick = (e) => {
                    e.stopPropagation();
                    closeCelestialDatePicker();
                };
            }

            // Global capture click listener to dismiss on outside click
            window.addEventListener('pointerdown', (e) => {
                const popup = document.getElementById('celestial-datepicker-popup');
                if (!popup || popup.classList.contains('hidden')) return;
                if (popup.contains(e.target)) return;
                if (activeDatePickerInput && (activeDatePickerInput === e.target || activeDatePickerInput.contains(e.target))) return;
                if (e.target.closest && e.target.closest('[data-datepicker-toggle]')) return;
                closeCelestialDatePicker();
            }, true);

            // Dismiss if window resizes or scrolls
            window.addEventListener('resize', closeCelestialDatePicker);
            window.addEventListener('scroll', closeCelestialDatePicker, true);
        }

        function launchInAppMode() {
            const url = window.location.href.split('#')[0].split('?')[0];
            window.open(url, 'ApogeeAppWindow', 'popup=yes,width=1440,height=900,menubar=no,toolbar=no,location=no,status=no,resizable=yes');
        }

        window.openCelestialDatePicker = openCelestialDatePicker;
        window.closeCelestialDatePicker = closeCelestialDatePicker;
        window.isCelestialDatePickerOpen = isCelestialDatePickerOpen;
        window.selectCelestialDate = selectCelestialDate;
        window.initCelestialDatePickerEvents = initCelestialDatePickerEvents;
        window.launchInAppMode = launchInAppMode;


if (typeof window !== "undefined") {
    window.openCelestialDatePicker = openCelestialDatePicker;
    window.closeCelestialDatePicker = closeCelestialDatePicker;
    window.isCelestialDatePickerOpen = isCelestialDatePickerOpen;
    window.selectCelestialDate = selectCelestialDate;
    window.initCelestialDatePickerEvents = initCelestialDatePickerEvents;
    window.launchInAppMode = launchInAppMode;
}

export {
    openCelestialDatePicker,
    closeCelestialDatePicker,
    isCelestialDatePickerOpen,
    selectCelestialDate,
    initCelestialDatePickerEvents,
    launchInAppMode
};
