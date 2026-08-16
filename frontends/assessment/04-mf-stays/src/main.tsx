import { createRoot } from 'react-dom/client';
import App from './App';
/* Order: legacy feature CSS → design system (tokens + primitives + chrome) */
import './styles.css';
import './design-system/sabat.css';
import './bookingCalendar/booking-calendar.css';
import './becomeHost/become-host.css';
import './becomeHost/become-host-layout.css';

createRoot(document.getElementById('root')!).render(<App />);
