import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      heroTitle: 'Good Food Deserves a Second Chance.',
      donateCta: 'Donate Surplus Food',
      findCta: 'Find Available Food',
      navHome: 'Home',
      navHowItWorks: 'How It Works',
      navImpact: 'Impact',
      navAbout: 'About Us',
      navLogin: 'Login',
      navGetStarted: 'Get Started',
    },
  },
  hi: {
    translation: {
      heroTitle: 'अच्छा भोजन दूसरे अवसर का हकदार है।',
      donateCta: 'अतिरिक्त भोजन दान करें',
      findCta: 'उपलब्ध भोजन खोजें',
      navHome: 'होम',
      navHowItWorks: 'यह कैसे काम करता है',
      navImpact: 'प्रभाव',
      navAbout: 'हमारे बारे में',
      navLogin: 'लॉगिन',
      navGetStarted: 'शुरू करें',
    },
  },
  mr: {
    translation: {
      heroTitle: 'चांगल्या अन्नाला दुसरी संधी मिळायलाच हवी.',
      donateCta: 'अतिरिक्त अन्न दान करा',
      findCta: 'उपलब्ध अन्न शोधा',
      navHome: 'मुख्यपृष्ठ',
      navHowItWorks: 'हे कसे कार्य करते',
      navImpact: 'प्रभाव',
      navAbout: 'आमच्याबद्दल',
      navLogin: 'लॉगिन',
      navGetStarted: 'सुरू करा',
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;

