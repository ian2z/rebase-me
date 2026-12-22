import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ptUI from './locales/pt-BR/ui.json';
import ptLevels from './locales/pt-BR/levels.json';
import enUI from './locales/en/ui.json';
import enLevels from './locales/en/levels.json';
import { progressStore } from './storage/progressStore';

const saved = progressStore.load();

i18n.use(initReactI18next).init({
  resources: {
    'pt-BR': {
      translation: {
        ...ptUI,
        ...ptLevels,
      },
    },
    en: {
      translation: {
        ...enUI,
        ...enLevels,
      },
    },
  },
  lng: saved.language,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

if (typeof document !== 'undefined') {
  document.documentElement.lang = saved.language;
}

export default i18n;
