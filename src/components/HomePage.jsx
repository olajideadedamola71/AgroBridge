import "./HomePage.css";

const featuredProducts = [
  {
    name: "Fresh tomatoes",
    category: "Vegetables",
    price: "From ₦22,000",
    unit: "per basket",
    image:
      "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=900&q=85",
  },
  {
    name: "Sweet yellow corn",
    category: "Grains & staples",
    price: "From ₦1,200",
    unit: "per kg",
    image:
      "https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=900&q=85",
  },
  {
    name: "Ripe plantain",
    category: "Fruits",
    price: "From ₦8,500",
    unit: "per bunch",
    image:
      "https://images.unsplash.com/photo-1528825871115-3581a5387919?auto=format&fit=crop&w=900&q=85",
  },
];

const benefits = [
  {
    icon: "↔",
    title: "Buy direct from farmers",
    description:
      "Connect with the people who grow your food and keep more value in the local food chain.",
  },
  {
    icon: "₦",
    title: "Compare prices with ease",
    description:
      "See offers from different sellers side by side and choose what works for your business.",
  },
  {
    icon: "✳",
    title: "Discover fresh produce",
    description:
      "Find seasonal crops and quality produce from farms across Lagos State.",
  },
  {
    icon: "↗",
    title: "Grow your farm business",
    description:
      "Give your produce a storefront and reach more buyers looking for local supply.",
  },
];

const steps = [
  ["01", "Create your demo profile", "Join as a farmer or a buyer in just a few steps."],
  ["02", "Find your match", "Browse produce, compare sellers, or share what you need."],
  ["03", "Connect with confidence", "Send a request and follow its status in your workspace."],
];

const popularCategories = ["Vegetables", "Grains & staples", "Fruits", "Poultry"];

function HomePage({ onExplore, onJoin }) {
  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="home-eyebrow"><span /> ROOTED IN LAGOS, MADE FOR GROWTH</span>
          <h1>Good food starts with a <em>stronger connection.</em></h1>
          <p>
            AgroBridge brings local farmers and food buyers together. Discover
            fresh produce, compare prices, and build better supply relationships.
          </p>
          <div className="home-hero-actions">
            <button className="home-button home-button-primary" onClick={onExplore} type="button">
              Explore marketplace <span aria-hidden="true">→</span>
            </button>
            <button className="home-button home-button-secondary" onClick={onJoin} type="button">
              Join AgroBridge
            </button>
          </div>
          <div className="home-trust-note">
            <span className="trust-avatars" aria-hidden="true"><i>F</i><i>B</i><i>+</i></span>
            <span>Built for local farms and the people they feed</span>
          </div>
        </div>
        <div className="home-hero-image" role="img" aria-label="Freshly harvested produce at a farm market">
          <div className="hero-image-caption">
            <span className="caption-dot" />
            <span><strong>From farm to table</strong><small>Closer, clearer, more connected.</small></span>
          </div>
        </div>
        <div className="hero-decoration" aria-hidden="true">✳</div>
      </section>

      <section className="home-featured section-block">
        <div className="section-heading">
          <div>
            <span className="home-section-kicker">FRESH FROM THE MARKET</span>
            <h2>Explore what’s in season</h2>
          </div>
          <button className="home-link-button" onClick={onExplore} type="button">
            Browse all produce <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="home-product-grid">
          {featuredProducts.map((product) => (
            <button className="home-product-card" key={product.name} onClick={onExplore} type="button">
              <span className="home-product-image" style={{ backgroundImage: `url("${product.image}")` }} />
              <span className="home-product-info">
                <small>{product.category}</small>
                <strong>{product.name}</strong>
                <span><b>{product.price}</b> {product.unit}</span>
              </span>
              <span className="product-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
        </div>
        <div className="home-popular-categories">
          <strong>Popular categories</strong>
          <div>
            {popularCategories.map((category) => (
              <button key={category} onClick={onExplore} type="button">
                {category}<span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="home-benefits section-block">
        <div className="section-heading centered-heading">
          <span className="home-section-kicker">WHY AGROBRIDGE</span>
          <h2>A better way to grow together</h2>
          <p>One marketplace, more ways for farmers and buyers to thrive.</p>
        </div>
        <div className="benefit-grid">
          {benefits.map((benefit) => (
            <article className="benefit-card" key={benefit.title}>
              <span className="benefit-icon" aria-hidden="true">{benefit.icon}</span>
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-how section-block">
        <div className="how-intro">
          <span className="home-section-kicker">SIMPLE BY DESIGN</span>
          <h2>From the first hello to harvest day.</h2>
          <p>Start a conversation and make your next produce connection count.</p>
          <button className="home-text-link" onClick={onJoin} type="button">
            Get started today <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="how-steps">
          {steps.map(([number, title, description]) => (
            <article className="how-step" key={number}>
              <span className="step-number">{number}</span>
              <div><h3>{title}</h3><p>{description}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-cta">
        <div>
          <span className="home-section-kicker">LET’S GROW SOMETHING GOOD</span>
          <h2>Your next great connection starts here.</h2>
          <p>Join the local food community and find your place in the chain.</p>
        </div>
        <button className="home-button home-button-light" onClick={onJoin} type="button">
          Create your demo profile <span aria-hidden="true">→</span>
        </button>
        <span className="cta-leaf" aria-hidden="true">✳</span>
      </section>
      <p className="home-demo-disclaimer">
        Demo marketplace · Listings and activity are saved in this browser only.
      </p>
    </div>
  );
}

export default HomePage;
