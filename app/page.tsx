import VoiceAgent from './components/VoiceAgent';

const values = [
  {
    title: 'Weave heritage',
    description: 'Varha works directly with 180+ artisan looms, reviving Kanjivaram motifs with contemporary palettes.'
  },
  {
    title: 'Tailored intelligence',
    description: 'The agent listens for occasion, climate, and jewellery cues to assemble looks that feel handcrafted for you.'
  },
  {
    title: 'Seamless concierge',
    description: 'From virtual trials to global delivery, every detail is orchestrated by Varha stylists and craftsmen.'
  }
];

export default function Home() {
  return (
    <main>
      <div className="hero">
        <div className="hero-content">
          <p className="tag">Varha / Couture Intelligence</p>
          <h1>Voice-call stylist concierge for modern Indian celebrations.</h1>
          <p>
            Let Varha interpret your celebration story and articulate handcrafted outfits. Start a live voice call, speak
            in English or Hinglish, and receive couture edits, delivery guidance, and styling rituals tailored for your
            family.
          </p>
        </div>
        <div className="hero-card">
          <div>
            <span>Hotline</span>
            <p>+91 90000 55544</p>
          </div>
          <div>
            <span>Ateliers</span>
            <p>Hyderabad · Bengaluru · Mumbai pop-up · Delhi trunk show</p>
          </div>
          <div>
            <span>Languages</span>
            <p>English · Hindi · Telugu (via stylist follow-up)</p>
          </div>
        </div>
      </div>

      <section className="values">
        {values.map((value) => (
          <article key={value.title}>
            <h3>{value.title}</h3>
            <p>{value.description}</p>
          </article>
        ))}
      </section>

      <VoiceAgent />

      <section className="footer">
        <div>
          <h4>Rituals we style best</h4>
          <ul>
            <li>Kanjivaram pheras ensembles</li>
            <li>Haldi &amp; mehendi pastel edits</li>
            <li>Menswear bandhgalas &amp; sherwanis</li>
            <li>Festive workwear capsules</li>
          </ul>
        </div>
        <div>
          <h4>Concierge promises</h4>
          <ul>
            <li>Artisan-first supply chain</li>
            <li>Made-to-measure within 21 days</li>
            <li>Global delivery with concierge unpacking</li>
            <li>Virtual fittings via Varha Studio App</li>
          </ul>
        </div>
        <div>
          <h4>Need anything else?</h4>
          <p>
            Email <a href="mailto:concierge@varha.in">concierge@varha.in</a> or WhatsApp our stylists to extend the
            conversation beyond the call.
          </p>
        </div>
      </section>
    </main>
  );
}
