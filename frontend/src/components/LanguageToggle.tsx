import type { Language } from '../i18n/translations';

// #region Language Switcher Component
interface LanguageToggleProps {
  lang: Language;
  onChange: (nextLang: Language) => void;
}

export function LanguageToggle({ lang, onChange }: LanguageToggleProps) {
  return (
    <div className="lang-toggle" role="group" aria-label="Language selector">
      <button
        type="button"
        aria-pressed={lang === 'en'}
        className={lang === 'en' ? 'lang-pill is-active' : 'lang-pill'}
        onClick={() => onChange('en')}
      >
        EN
      </button>
      <button
        type="button"
        lang="am"
        aria-pressed={lang === 'am'}
        className={lang === 'am' ? 'lang-pill is-active' : 'lang-pill'}
        onClick={() => onChange('am')}
      >
        አማ
      </button>
    </div>
  );
}
// #endregion
