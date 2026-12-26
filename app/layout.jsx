import "./globals.css";

export const metadata = {
  title: "Mia's Cakes and Treats",
  description: "Baked with love, served with sweetness.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}