import "./globals.css";

export const metadata = {
  title: "Mia's Cakes & Treats | Made for the sweetest moments",
  description:
    "Discover handcrafted cakes and treats from Mia's Cakes & Treats. Browse the menu and send an order request.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}