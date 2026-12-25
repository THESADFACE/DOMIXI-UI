import { DOMIXI_CSS_CLASSES, DOMIXI_UI_IDS } from '../core/ui_ids.mjs';

/**
 * Tactile sliding language switch (VI <-> EN) supporting click, keyboard
 * (Space/Enter/ArrowLeft/ArrowRight), and horizontal pointer drag.
 */
export class DomixiLanguageSliderComponent {
  constructor(localeController) {
    this._locale = localeController;
  }

  renderMarkup() {
    const lang = this._locale.language;
    const isEn = lang === 'en';
    return `
      <div
        id="${DOMIXI_UI_IDS.ctrlLangSlider}"
        class="${DOMIXI_CSS_CLASSES.langSlider}"
        role="switch"
        tabindex="0"
        aria-checked="${isEn ? 'true' : 'false'}"
        aria-label="${this._locale.t('lang.ariaLabel')}"
        data-lang="${lang}"
      >
        <span id="${DOMIXI_UI_IDS.ctrlLangThumb}" class="${DOMIXI_CSS_CLASSES.langSliderThumb}" aria-hidden="true"></span>
        <button type="button" id="${DOMIXI_UI_IDS.ctrlLangOptVi}" class="${DOMIXI_CSS_CLASSES.langSliderOption} ${!isEn ? 'is-active' : ''}" data-set-lang="vi">
          ${this._locale.t('lang.vi')}
        </button>
        <button type="button" id="${DOMIXI_UI_IDS.ctrlLangOptEn}" class="${DOMIXI_CSS_CLASSES.langSliderOption} ${isEn ? 'is-active' : ''}" data-set-lang="en">
          ${this._locale.t('lang.en')}
        </button>
      </div>
    `;
  }

  bindEvents(rootEl) {
    const slider = rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlLangSlider}`);
    if (!slider) return;

    let pointerStartX = null;
    slider.addEventListener('pointerdown', (e) => {
      pointerStartX = e.clientX;
    });
    slider.addEventListener('pointerup', (e) => {
      if (pointerStartX === null) return;
      const dx = e.clientX - pointerStartX;
      pointerStartX = null;
      if (dx > 18) this._locale.setLanguage('en');
      else if (dx < -18) this._locale.setLanguage('vi');
    });

    slider.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-lang]');
      if (btn) {
        this._locale.setLanguage(btn.getAttribute('data-set-lang'));
      } else {
        this._locale.toggle();
      }
    });

    slider.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        this._locale.setLanguage('en');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this._locale.setLanguage('vi');
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this._locale.toggle();
      }
    });
  }
}
