import './globals.css';
export const metadata = { title: 'Product Reseller Inventory Tracker', description: 'Reseller`s inventory, deliveries and collections' };
export default function RootLayout({ children }) {
  return (<html lang="en"><body>{children}</body></html>);
}
