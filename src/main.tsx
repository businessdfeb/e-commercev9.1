import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { LanguageProvider } from './i18n/LanguageContext.tsx';
import { MarketingProvider } from './components/MarketingContext';
import { ProductProvider } from './components/ProductContext';
import { CustomerProvider } from './components/CustomerContext';
import { OrderProvider } from './components/OrderContext';
import { SettingsProvider } from './components/SettingsContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <ProductProvider>
        <CustomerProvider>
          <OrderProvider>
            <SettingsProvider>
              <MarketingProvider>
                <App />
              </MarketingProvider>
            </SettingsProvider>
          </OrderProvider>
        </CustomerProvider>
      </ProductProvider>
    </LanguageProvider>
  </StrictMode>,
);
