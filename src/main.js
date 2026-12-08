import './styles/main.css';
import { App } from './app/App.js';
import { registerSW } from 'virtual:pwa-register';

const app = new App();
app.init();

if (import.meta.env.PROD) {
  registerSW({ immediate: true });
}
