'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { en } from '@/messages/en';
import { km } from '@/messages/km';

type Locale = 'km' | 'en';
type Translations = typeof en;

interface LanguageContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('km');

  useEffect(() => {
    const saved = localStorage.getItem('sms_locale') as Locale | null;
    if (saved && (saved === 'km' || saved === 'en')) {
      setLocale(saved);
    }
  }, []);

  const handleSetLocale = (newLocale: Locale) => {
    setLocale(newLocale);
    localStorage.setItem('sms_locale', newLocale);
  };

  const toggleLocale = () => {
    handleSetLocale(locale === 'km' ? 'en' : 'km');
  };

  const t = locale === 'km' ? (km as Translations) : en;

  return (
    <LanguageContext.Provider value={{ locale, setLocale: handleSetLocale, toggleLocale, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
