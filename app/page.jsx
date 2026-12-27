import OrderForm from "./OrderForm";
import CelebrationMode from "./CelebrationMode";

const navItems = [
  ["Home", "#home"],
  ["About", "#about"],
  ["Order", "#order"],
  ["Reviews", "#reviews"],
  ["Contact", "#contact"],
];

export default function Home() {
  return (
    <main>
      <CelebrationMode />
      <header className="site-header">
        <a className="brand" href="#home">MIA'S <span>CAKES & TREATS</span></a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
        </nav>
        <details className="mobile-nav">
          <summary aria-label="Open navigation"><span></span><span></span><span></span></summary>
          <nav aria-label="Mobile navigation">
            {navItems.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
          </nav>
        </details>
      </header>

      <section className="hero" id="home">
        <div className="hero-sparkle sparkle-one">✳</div>
        <div className="hero-sparkle sparkle-two">✧</div>
        <p className="eyebrow">A LITTLE SOMETHING SWEET</p>
        <h1>Welcome to <em>Mia’s</em><br />Cakes and Treats</h1>
        <p className="tagline">Baked with love, served with sweetness.</p>
        <a className="button button-dark" href="#order">Order something sweet <span>↗</span></a>
        <div className="hero-note">Made fresh, with a whole lot of love ♡</div>
      </section>

      <section className="about section-wrap" id="about">
        <div className="section-kicker">A STORY THAT STARTED WITH A WHISK</div>
        <div className="about-card">
          <div className="about-stamp">MADE<br />WITH<br /><b>LOVE</b></div>
          <div>
            <p className="eyebrow">HELLO, SWEET FRIEND</p>
            <h2>Meet <em>Mia</em></h2>
            <p className="about-copy">What started as a little love for baking as a teenager slowly grew into something much sweeter. Mia turned that passion into a business, creating treats meant to make ordinary moments feel special. Every bake is made with care, a dash of creativity, and lots of love. Thank you for being part of the journey.</p>
            <div className="signature">With love, Mia <span>♡</span></div>
          </div>
        </div>
      </section>

      <section className="order-section section-wrap" id="order">
        <div className="order-card">
          <div className="order-decoration">♡</div>
          <p className="eyebrow">YOUR NEXT SWEET MOMENT</p>
          <h2>Something lovely<br />is <em>waiting for you.</em></h2>
          <p className="order-notice">Please place your orders at least one week in advance.</p>
          <p className="small-note">Custom treats, thoughtful details, and sweetness made just for you.</p>
          <OrderForm />
        </div>
      </section>

      <section className="reviews section-wrap" id="reviews">
        <p className="eyebrow">KIND WORDS, SWEET MEMORIES</p>
        <h2>Client <em>Reviews</em></h2>
        <p className="review-intro">The sweetest part of baking is being part of your special moments.</p>
        <div className="review-placeholder">
          <span>“</span>
          <p>We can’t wait to share lovely words from our customers here.</p>
          <small>YOUR KIND WORDS BELONG HERE</small>
        </div>
      </section>

      <section className="contact-section" id="contact">
        <p className="eyebrow">LET'S MAKE YOUR DAY A LITTLE SWEETER</p>
        <h2>Have something sweet<br />in <em>mind?</em></h2>
        <a className="button button-dark" href="https://wa.me/260971607591">Chat with Mia on WhatsApp <span>↗</span></a>
        <p className="contact-handle">Instagram · <a href="https://www.instagram.com/mias_cakes_and_treats/" target="_blank" rel="noreferrer">@mias_cakes_and_treats</a></p>
      </section>

      <footer className="site-footer">
        <a className="footer-brand" href="#home">MIA'S CAKES & TREATS</a>
        <p>Website created by Samirah Muhammed Xareed</p>
        <span>Made with care ♡</span>
      </footer>
    </main>
  );
}