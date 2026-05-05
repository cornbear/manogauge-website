// App shell — routing + Tweaks panel + i18n + SEO

const { useState, useEffect, useCallback } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "theme": "light",
  "heroLayout": "split",
  "density": "comfortable",
  "accent": "orange",
  "lang": "en"
}/*EDITMODE-END*/;

const ACCENT_HUES = {
  orange: '0.68 0.18 45',
  red: '0.62 0.22 25',
  blue: '0.62 0.18 235',
  green: '0.62 0.16 150',
};

// SEO: page-specific titles and descriptions
const PAGE_SEO = {
  en: {
    home:       { title: 'Manogauge — Industrial Pressure Gauges & Thermometers | Est. 2010', desc: 'Manogauge manufactures industrial pressure gauges, thermometers and specialty instruments. 15 product families, 143 models. ISO 9001, CE, KS certified. Exported to 23 countries.' },
    products:   { title: 'Pressure Gauge Catalog — 15 Families, 143 Models | Manogauge', desc: 'Browse Manogauge full product catalog: stainless steel, liquid-filled, diaphragm, vacuum pressure gauges, bimetal thermometers and more. Filter by category, material, size.' },
    industries: { title: 'Industry Applications — Chemical, Petrochemical, HVAC, Medical | Manogauge', desc: 'Manogauge pressure gauges serve chemical, petrochemical, food & beverage, HVAC, automotive, medical, marine and manufacturing industries worldwide.' },
    about:      { title: 'About Manogauge — 15 Years of Precision Instrument Manufacturing', desc: 'Founded in 2010 in Xianju, Zhejiang. National High-Tech Enterprise with 260-person team, 12,000m² facility. ISO 9001, CE, KS certified. Exporting to 23 countries.' },
    insights:   { title: 'Insights & Application Notes — Standards, Guides | Manogauge', desc: 'Application notes, standards explainers (EN 837-1, ASME B40.100), liquid fill guides, and industry news from Manogauge engineering team.' },
    rfq:        { title: 'Request a Quote — Get Pricing in 24 Hours | Manogauge', desc: 'Request a quote for industrial pressure gauges and thermometers. 24-hour engineer response. No MOQ for samples. Custom configurations reviewed at no charge.' },
  },
  zh: {
    home:       { title: 'Manogauge — 工业压力表与温度仪表制造商 | 创立于2010', desc: 'Manogauge（新众鑫仪表）专业制造工业压力表、温度计及特种仪表。15大产品系列、143个型号。ISO 9001、CE、KS认证。远销23个国家。' },
    products:   { title: '压力表产品目录 — 15大系列 143个型号 | Manogauge', desc: '浏览Manogauge完整产品目录：不锈钢、充油、膜片、真空压力表，双金属温度计等。支持按类别、材质、尺寸筛选。' },
    industries: { title: '行业应用 — 化工、石油、暖通、医疗 | Manogauge', desc: 'Manogauge压力表服务于化工、石油石化、食品饮料、暖通空调、汽车、医疗、船舶及机械制造等行业。' },
    about:      { title: '关于我们 — 十五年精密仪表制造 | Manogauge', desc: '2010年创立于浙江仙居，国家高新技术企业，260人团队，1.2万平米厂区。ISO 9001、CE、KS认证，远销23个国家。' },
    insights:   { title: '资讯中心 — 标准解读、应用手记 | Manogauge', desc: '应用手记、标准解读（EN 837-1、ASME B40.100）、充液选型指南，以及Manogauge工程团队的行业洞察。' },
    rfq:        { title: '索取报价 — 24小时工程师回复 | Manogauge', desc: '在线索取工业压力表和温度仪表报价。24小时工程师回复，样品无最小起订量，免费定制评估。' },
  },
};

// Hash-based routing helpers
function pageToHash(page) {
  if (page === 'home') return '';
  if (page.startsWith('product:')) return 'product/' + page.split(':')[1];
  return page;
}

function hashToPage(hash) {
  const h = hash.replace(/^#\/?/, '');
  if (!h || h === 'home') return 'home';
  if (h.startsWith('product/')) return 'product:' + h.split('/')[1];
  return h;
}

function updateSeoMeta(page, lang) {
  const pageKey = page.startsWith('product:') ? null : page;
  const seo = pageKey && PAGE_SEO[lang] && PAGE_SEO[lang][pageKey];

  if (page.startsWith('product:')) {
    const id = page.split(':')[1];
    const product = PRODUCTS.find(p => p.id === id);
    if (product) {
      const name = pname(id, lang);
      document.title = `${name} — ${product.sku} | Manogauge`;
      const desc = lang === 'zh'
        ? `${name}（${product.sku}）— 量程${product.range}，精度${product.accuracy}，材质${product.material}。Manogauge专业制造。`
        : `${name} (${product.sku}) — Range ${product.range}, accuracy ${product.accuracy}, ${product.material}. Manufactured by Manogauge.`;
      document.querySelector('meta[name="description"]').setAttribute('content', desc);
      document.querySelector('meta[property="og:title"]').setAttribute('content', `${name} — ${product.sku} | Manogauge`);
      document.querySelector('meta[property="og:description"]').setAttribute('content', desc);
    }
  } else if (seo) {
    document.title = seo.title;
    document.querySelector('meta[name="description"]').setAttribute('content', seo.desc);
    document.querySelector('meta[property="og:title"]').setAttribute('content', seo.title);
    document.querySelector('meta[property="og:description"]').setAttribute('content', seo.desc);
  }

  // Update canonical and og:url
  const canonical = 'https://www.manogauge.com/' + (pageToHash(page) ? '#' + pageToHash(page) : '');
  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl) canonicalEl.setAttribute('href', canonical);
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute('content', canonical);
}

function App() {
  const [page, setPage] = useState(() => hashToPage(location.hash));
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const lang = tweaks.lang || 'en';

  // Sync hash → page state
  useEffect(() => {
    const onHash = () => setPage(hashToPage(location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (tweaks.theme === 'light') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', tweaks.theme);
  }, [tweaks.theme]);

  useEffect(() => {
    const hue = ACCENT_HUES[tweaks.accent] || ACCENT_HUES.orange;
    document.documentElement.style.setProperty('--accent', `oklch(${hue})`);
  }, [tweaks.accent]);

  useEffect(() => {
    document.documentElement.style.setProperty('--gutter', tweaks.density === 'compact' ? '24px' : '32px');
  }, [tweaks.density]);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  // SEO: update title + meta on page/lang change
  useEffect(() => { updateSeoMeta(page, lang); }, [page, lang]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [page]);

  // Navigate: update hash (which triggers hashchange → setPage)
  const setNav = useCallback((target) => {
    const newHash = pageToHash(target);
    if (newHash) {
      location.hash = newHash;
    } else {
      // home — clear hash
      history.pushState(null, '', location.pathname + location.search);
      setPage('home');
    }
  }, []);

  let pageContent;
  if (page === 'home') pageContent = <HomePage setPage={setNav} heroLayout={tweaks.heroLayout} lang={lang} />;
  else if (page === 'products') pageContent = <ListingPage setPage={setNav} lang={lang} />;
  else if (page === 'industries') pageContent = <IndustriesPage setPage={setNav} lang={lang} />;
  else if (page === 'about') pageContent = <AboutPage setPage={setNav} lang={lang} />;
  else if (page === 'insights') pageContent = <InsightsPage setPage={setNav} lang={lang} />;
  else if (page === 'rfq') pageContent = <RfqPage lang={lang} />;
  else if (page.startsWith('product:')) {
    const id = page.split(':')[1];
    pageContent = <DetailPage productId={id} setPage={setNav} lang={lang} />;
  }

  const navPage = page.startsWith('product:') ? 'products' : page;
  const setLang = (v) => setTweak('lang', v);

  return (
    <div className="page" data-screen-label={page} data-lang={lang}>
      <Nav page={navPage} setPage={setNav} lang={lang} setLang={setLang} />
      <main>{pageContent}</main>
      <Footer setPage={setNav} lang={lang} />

      <TweaksPanel title={t('tw.title', lang)}>
        <TweakSection title={t('tw.lang', lang)}>
          <TweakRadio
            value={lang}
            onChange={setLang}
            options={[
              { value: 'en', label: t('tw.lang.en', lang) },
              { value: 'zh', label: t('tw.lang.zh', lang) },
            ]}
          />
        </TweakSection>
        <TweakSection title={t('tw.theme', lang)}>
          <TweakRadio
            value={tweaks.theme}
            onChange={v => setTweak('theme', v)}
            options={[
              { value: 'light', label: t('tw.theme.light', lang) },
              { value: 'dark', label: t('tw.theme.dark', lang) },
              { value: 'blueprint', label: t('tw.theme.bp', lang) },
            ]}
          />
        </TweakSection>
        <TweakSection title={t('tw.accent', lang)}>
          <TweakRadio
            value={tweaks.accent}
            onChange={v => setTweak('accent', v)}
            options={[
              { value: 'orange', label: t('tw.accent.orange', lang) },
              { value: 'red', label: t('tw.accent.red', lang) },
              { value: 'blue', label: t('tw.accent.blue', lang) },
              { value: 'green', label: t('tw.accent.green', lang) },
            ]}
          />
        </TweakSection>
        <TweakSection title={t('tw.hero', lang)}>
          <TweakRadio
            value={tweaks.heroLayout}
            onChange={v => setTweak('heroLayout', v)}
            options={[
              { value: 'split', label: t('tw.hero.split', lang) },
              { value: 'centered', label: t('tw.hero.center', lang) },
            ]}
          />
        </TweakSection>
        <TweakSection title={t('tw.density', lang)}>
          <TweakRadio
            value={tweaks.density}
            onChange={v => setTweak('density', v)}
            options={[
              { value: 'comfortable', label: t('tw.density.comfy', lang) },
              { value: 'compact', label: t('tw.density.compact', lang) },
            ]}
          />
        </TweakSection>
        <TweakSection title={t('tw.nav', lang)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {['home', 'products', 'product:mg-100', 'industries', 'insights', 'about', 'rfq'].map(p => (
              <button key={p}
                onClick={() => setPage(p)}
                style={{
                  textAlign: 'left',
                  padding: '6px 10px',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius)',
                  background: page === p ? 'var(--ink)' : 'var(--bg)',
                  color: page === p ? 'var(--bg)' : 'var(--ink-2)',
                  fontFamily: 'JetBrains Mono',
                  fontSize: 11,
                  cursor: 'pointer',
                }}>
                {p === 'product:mg-100' ? '→ product detail' : `→ ${p}`}
              </button>
            ))}
          </div>
        </TweakSection>
      </TweaksPanel>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
