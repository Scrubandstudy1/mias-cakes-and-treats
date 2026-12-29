const categories = [
  { number: "01", title: "Celebration cakes", note: "Made for the moments worth remembering", tone: "cake" },
  { number: "02", title: "Cupcakes & minis", note: "Little treats, lovely details", tone: "cupcake" },
  { number: "03", title: "Sweet treats", note: "A little something for every craving", tone: "treat" },
];

export default function HomePage() {
  return (
    <main>
      <div className="announcement">A little sweetness goes a long way · Lusaka, Zambia</div>
      <header className="site-header">
        <a className="wordmark" href="#" aria-label="Mia's Cakes and Treats home">
          <span className="wordmark-mark">M</span>
          <span>MIA'S <i>CAKES & TREATS</i></span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#story">Our story</a>
          <a href="#menu">The menu</a>
          <a href="#contact">Find us</a>
        </nav>
        <a className="header-cta" href="#order">Make an enquiry <span>↗</span></a>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span /> SMALL BATCH · MADE WITH HEART</p>
          <h1>Sweet things<br />are <em>worth</em><br />celebrating.</h1>
          <p className="hero-description">
            Thoughtfully made cakes and treats for the people, days and little
            moments that make life lovely.
          </p>
          <div className="hero-actions">
            <a className="button button-dark" href="#menu">Explore the menu <span>↗</span></a>
            <a className="text-link" href="#story">A little about Mia <span>→</span></a>
          </div>
          <div className="hero-footnote"><span>01 / 03</span><span>BAKED WITH LOVE IN LUSAKA</span></div>
        </div>
        <div className="hero-art" aria-label="Decorative illustration of a celebration cake">
          <div className="art-sun" />
          <div className="art-caption">THE SWEETEST<br />DETAILS MATTER</div>
          <div className="cake-plate" />
          <div className="cake cake-bottom"><span /></div>
          <div className="cake cake-top"><span /></div>
          <div className="cake-topper">✳</div>
          <div className="art-stamp">MADE<br />WITH<br /><b>LOVE</b></div>
        </div>
      </section>

      <section className="intro-strip" id="story">
        <span className="section-kicker">A NOTE FROM MIA</span>
        <p>Good baking is more than a recipe. It's care, creativity, and making someone feel <em>celebrated.</em></p>
        <span className="signature">Mia ♡</span>
      </section>

      <section className="menu-preview" id="menu">
        <div className="section-heading">
          <div><span className="section-kicker">A LITTLE OF WHAT WE LOVE</span><h2>Something sweet<br /><em>for every occasion.</em></h2></div>
          <p>From the centrepiece to the last little bite, find a treat that feels just right.</p>
        </div>
        <div className="category-grid">
          {categories.map((category) => (
            <article className="category-card" key={category.number}>
              <div className={`category-art ${category.tone}`}><span>{category.number}</span><i>✳</i></div>
              <div className="category-meta"><div><h3>{category.title}</h3><p>{category.note}</p></div><span className="round-arrow">↗</span></div>
            </article>
          ))}
        </div>
        <p className="menu-note">Our full menu and custom options will be available here soon.</p>
      </section>

      <section className="order-band" id="order">
        <div><span className="section-kicker">LET'S MAKE IT SPECIAL</span><h2>Have something<br /><em>sweet in mind?</em></h2></div>
        <div className="order-band-copy"><p>Tell us what you're dreaming of. Send an order request with your preferred date and we'll be in touch to confirm the details.</p><a className="button button-light" href="#contact">Start an enquiry <span>↗</span></a></div>
      </section>

      <footer id="contact">
        <a className="footer-brand" href="#">MIA'S <i>CAKES & TREATS</i></a>
        <p>Made with care. Shared with joy.</p>
        <span>© {new Date().getFullYear()} Mia's Cakes & Treats · Lusaka, Zambia</span>
      </footer>
    </main>
  );
}