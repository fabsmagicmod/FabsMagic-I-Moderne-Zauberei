import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

async function startServer() {
  const app = express();
  app.use(express.json());

  const getOrigin = (req: express.Request) => {
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
    if (host) return `${proto}://${host}`;
    return process.env.APP_URL || 'https://ais-pre-2u5jhpjlt6pyqupwfqwzzo-831213278617.europe-west2.run.app';
  };

  app.get('/robots.txt', (req, res) => {
    const origin = getOrigin(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\n\nUser-agent: Googlebot\nAllow: /\n\nUser-agent: Googlebot-Image\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = getOrigin(req);
    const today = new Date().toISOString().split('T')[0];
    const pages = [
      {
        path: '/',
        changefreq: 'weekly',
        priority: '1.0',
        images: [
          { loc: `${origin}/assets/aistudio/Bild_02.12.26_um_16.27_3f5d4d8b.jpeg`, title: 'FabsMagic – Zauberkünstler Fabian Stucky auf der Bühne in Deutschland' },
          { loc: `${origin}/icon-512.png`, title: 'FabsMagic Logo' },
        ],
      },
      {
        path: '/grossillusionsshow',
        changefreq: 'weekly',
        priority: '0.9',
        images: [
          { loc: `${origin}/assets/aistudio/Gro_illusionsshow_1_24904569.jpg`, title: 'FabsMagic Großillusionsshow – Original Illusionen aus Las Vegas' },
          { loc: `${origin}/assets/aistudio/Gro_illusionsshow_2_46f9b26c.jpg`, title: 'Großillusionsshow Bühneninszenierung FabsMagic' },
        ],
      },
      {
        path: '/programme',
        changefreq: 'monthly',
        priority: '0.9',
        images: [
          { loc: `${origin}/assets/aistudio/Magische_Momente_Zaubershow_f_r_Erwachsene_ee87c467.jpg`, title: 'Magische Momente – Zaubershow für Erwachsene' },
        ],
      },
      {
        path: '/anlaesse',
        changefreq: 'monthly',
        priority: '0.8',
        images: [
          { loc: `${origin}/assets/aistudio/Firmenfeiern_790aa519.jpg`, title: 'Zauberkünstler für Firmenfeiern, Galas & Events' },
        ],
      },
      {
        path: '/zauberworkshop',
        changefreq: 'monthly',
        priority: '0.8',
        images: [
          { loc: `${origin}/assets/aistudio/IMG_7492_b8eae3a2.jpeg`, title: 'Zauberworkshop Magische Momente erschaffen – FabsMagic' },
        ],
      },
      {
        path: '/impressionen',
        changefreq: 'monthly',
        priority: '0.7',
        images: [
          { loc: `${origin}/assets/aistudio/Galerie_1_c6b2ba0e.jpg`, title: 'Impressionen aus den Zaubershows von FabsMagic' },
        ],
      },
      {
        path: '/ueber-fabsmagic',
        changefreq: 'monthly',
        priority: '0.8',
        images: [
          { loc: `${origin}/assets/aistudio/_ber_Mich_96ce5c5d.jpg`, title: 'Fabian Stucky – Zauberkünstler & Illusionist FabsMagic' },
        ],
      },
      {
        path: '/termine',
        changefreq: 'weekly',
        priority: '0.8',
        images: [],
      },
      {
        path: '/kontakt',
        changefreq: 'monthly',
        priority: '0.8',
        images: [],
      },
    ];

    const urlEntries = pages
      .map(
        (page) => `  <url>
    <loc>${origin}${page.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>${page.images
          .map(
            (img) => `
    <image:image>
      <image:loc>${img.loc}</image:loc>
      <image:title>${img.title}</image:title>
    </image:image>`
          )
          .join('')}
  </url>`
      )
      .join('\n');

    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlEntries}
</urlset>`);
  });

  app.get('/api/export-fertige-webseite.zip', async (_req, res) => {
    try {
      const zipPath = '/tmp/fabsmagic-fertige-webseite-dist.zip';
      if (!fs.existsSync(zipPath)) {
        const { execSync } = await import('child_process');
        execSync('npm run build', { stdio: 'ignore' });
        execSync(
          `python3 -c "import zipfile, os
with zipfile.ZipFile('${zipPath}', 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk('dist'):
        for file in files:
            full_path = os.path.join(root, file)
            zf.write(full_path, os.path.relpath(full_path, 'dist'))"`
        );
      }
      res.download(zipPath, 'fabsmagic-fertige-webseite.zip');
    } catch (err) {
      console.error('Export dist zip error:', err);
      res.status(500).send('Fehler beim Erstellen der ZIP-Datei.');
    }
  });

  app.get('/api/export-quellcode.zip', async (_req, res) => {
    try {
      const zipPath = '/tmp/fabsmagic-quellcode.zip';
      if (!fs.existsSync(zipPath)) {
        const { execSync } = await import('child_process');
        execSync(
          `python3 -c "import zipfile, os
exclude_dirs = {'node_modules', 'dist', '.git', '.aistudio'}
with zipfile.ZipFile('${zipPath}', 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk('.'):
        dirs[:] = [d for d in dirs if d not in exclude_dirs]
        for file in files:
            full_path = os.path.join(root, file)
            zf.write(full_path, os.path.relpath(full_path, '.'))"`
        );
      }
      res.download(zipPath, 'fabsmagic-quellcode.zip');
    } catch (err) {
      console.error('Export source zip error:', err);
      res.status(500).send('Fehler beim Erstellen der Quellcode-ZIP-Datei.');
    }
  });

  app.get('/api/fabsmagic-hintergrund-querformat.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-hintergrund-querformat.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-hintergrund-querformat.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-hintergrund-querformat.png');
  });

  app.get('/api/fabsmagic-hintergrund-hochformat.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-hintergrund-hochformat.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-hintergrund-hochformat.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-hintergrund-hochformat.png');
  });

  app.get('/api/fabsmagic-instagram-story.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-story.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-story.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.download(filePath, 'fabsmagic-instagram-story.png');
  });

  app.get('/api/fabsmagic-instagram-werbung.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-werbung.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-werbung.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.download(filePath, 'fabsmagic-instagram-werbung.png');
  });

  app.get('/api/fabsmagic-instagram-beitrag-quadrat.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-beitrag-quadrat.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-beitrag-quadrat.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.download(filePath, 'fabsmagic-instagram-beitrag-quadrat.png');
  });

  app.get('/api/fabsmagic-instagram-vorhang-story.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-vorhang-story.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-vorhang-story.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-instagram-vorhang-story.png');
  });

  app.get('/api/fabsmagic-instagram-vorhang-quadrat.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-vorhang-quadrat.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-vorhang-quadrat.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-instagram-vorhang-quadrat.png');
  });

  app.get('/api/fabsmagic-instagram-grossillusionsshow-story.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-grossillusionsshow-story.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-grossillusionsshow-story.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-instagram-grossillusionsshow-story.png');
  });

  app.get('/api/fabsmagic-instagram-grossillusionsshow-quadrat.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-grossillusionsshow-quadrat.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-grossillusionsshow-quadrat.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-instagram-grossillusionsshow-quadrat.png');
  });

  app.get('/api/fabsmagic-instagram-termine-story.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-termine-story.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-termine-story.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-instagram-termine-story.png');
  });

  app.get('/api/fabsmagic-instagram-termine-quadrat.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-instagram-termine-quadrat.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-instagram-termine-quadrat.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-instagram-termine-quadrat.png');
  });

  app.get('/api/fabsmagic-grossillusionsshow-schriftzug-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-grossillusionsshow-schriftzug-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-grossillusionsshow-schriftzug-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-grossillusionsshow-schriftzug-transparent.png');
  });

  app.get('/api/fabsmagic-original-illusionen-aus-las-vegas-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-original-illusionen-aus-las-vegas-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-original-illusionen-aus-las-vegas-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-original-illusionen-aus-las-vegas-transparent.png');
  });

  app.get('/api/fabsmagic-the-art-of-spectacular-entertainment-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-the-art-of-spectacular-entertainment-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-the-art-of-spectacular-entertainment-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-the-art-of-spectacular-entertainment-transparent.png');
  });

  app.get('/api/fabsmagic-jetzt-anfragen-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-jetzt-anfragen-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-jetzt-anfragen-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-jetzt-anfragen-transparent.png');
  });

  app.get('/api/fabsmagic-www-fabsmagic-de-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-www-fabsmagic-de-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-www-fabsmagic-de-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-www-fabsmagic-de-transparent.png');
  });

  app.get('/api/fabsmagic-mitglied-mzvd-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-mitglied-mzvd-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-mitglied-mzvd-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-mitglied-mzvd-transparent.png');
  });

  app.get('/api/fabsmagic-logo-gold-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-logo-gold-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-logo-gold-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-logo-gold-transparent.png');
  });

  app.get('/api/fabsmagic-logo-weihnachtsmuetze.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-logo-weihnachtsmuetze.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-logo-weihnachtsmuetze.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-logo-weihnachtsmuetze.png');
  });

  app.get('/api/fabsmagic-jugendmeisterschaft-logo-gold-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-jugendmeisterschaft-logo-gold-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-jugendmeisterschaft-logo-gold-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-jugendmeisterschaft-logo-gold-transparent.png');
  });

  app.get('/api/fabsmagic-youtube-thumbnail.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-youtube-thumbnail.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-youtube-thumbnail.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-youtube-thumbnail.png');
  });

  app.get('/api/fabsmagic-grossillusionsshow-komplett-logo-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-grossillusionsshow-komplett-logo-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-grossillusionsshow-komplett-logo-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-grossillusionsshow-komplett-logo-transparent.png');
  });

  app.get('/api/fabsmagic-youtube-thumbnail-grossillusionsshow.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-youtube-thumbnail-grossillusionsshow.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-youtube-thumbnail-grossillusionsshow.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-youtube-thumbnail-grossillusionsshow.png');
  });

  app.get('/api/fabsmagic-flyer-dina6-grossillusionsshow.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-flyer-dina6-grossillusionsshow.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-flyer-dina6-grossillusionsshow.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-flyer-dina6-grossillusionsshow.png');
  });

  app.get('/api/fabsmagic-flyer-dina6-grossillusionsshow-rueckseite.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-flyer-dina6-grossillusionsshow-rueckseite.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-flyer-dina6-grossillusionsshow-rueckseite.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-flyer-dina6-grossillusionsshow-rueckseite.png');
  });

  app.get('/api/fabsmagic-visitenkarte-vorderseite.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-visitenkarte-vorderseite.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-visitenkarte-vorderseite.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-visitenkarte-vorderseite.png');
  });

  app.get('/api/fabsmagic-visitenkarte-rueckseite.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-visitenkarte-rueckseite.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-visitenkarte-rueckseite.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-visitenkarte-rueckseite.png');
  });

  app.get('/api/fabsmagic-flyer-dina6-zauberworkshop.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-flyer-dina6-zauberworkshop.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-flyer-dina6-zauberworkshop.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-flyer-dina6-zauberworkshop.png');
  });

  app.get('/api/fabsmagic-flyer-dina6-zauberworkshop-rueckseite.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fabsmagic-flyer-dina6-zauberworkshop-rueckseite.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fabsmagic-flyer-dina6-zauberworkshop-rueckseite.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'fabsmagic-flyer-dina6-zauberworkshop-rueckseite.png');
  });

  app.get('/api/malbuch-ozean-dina4.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'malbuch-ozean-dina4.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'malbuch-ozean-dina4.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.download(filePath, 'malbuch-ozean-dina4.png');
  });

  const herminePages = [
    'hermine-malbuch-01-bowling.png',
    'hermine-malbuch-02-sonnenbaden.png',
    'hermine-malbuch-03-eisessen.png',
    'hermine-malbuch-04-fahrrad.png',
    'hermine-malbuch-05-backen.png',
    'hermine-malbuch-06-zelten.png',
    'hermine-malbuch-essenschaos.png',
    'hermine-malbuch-einkaufswagen.png',
    'hermine-malbuch-kinoabend.png',
    'hermine-malbuch-staubsauger.png',
    'hermine-malbuch-gymnastik.png',
    'hermine-malbuch-gute-nacht.png',
    'hermine-malbuch-abwasch.png',
    'hermine-malbuch-buegelaktion.png',
    'hermine-malbuch-guten-morgen.png',
  ];
  for (const filename of herminePages) {
    app.get(`/api/${filename}`, (_req, res) => {
      const publicFile = path.resolve(process.cwd(), 'public', filename);
      const distFile = path.resolve(process.cwd(), 'dist', filename);
      const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
      if (!fs.existsSync(filePath)) {
        res.status(404).send('Datei nicht gefunden.');
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.download(filePath, filename);
    });
  }

  app.get('/api/fm-studio-logo.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fm-studio-logo-blau.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fm-studio-logo-blau.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.download(filePath, 'fm-studio-logo-blau.png');
  });

  app.get('/api/fm-studio-logo-blau.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fm-studio-logo-blau.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fm-studio-logo-blau.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.download(filePath, 'fm-studio-logo-blau.png');
  });

  app.get('/api/fm-studio-logo-weiss-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fm-studio-logo-weiss-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fm-studio-logo-weiss-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.download(filePath, 'fm-studio-logo-weiss-transparent.png');
  });

  app.get('/api/fm-studio-logo-schwarz-transparent.png', (_req, res) => {
    const publicFile = path.resolve(process.cwd(), 'public', 'fm-studio-logo-schwarz-transparent.png');
    const distFile = path.resolve(process.cwd(), 'dist', 'fm-studio-logo-schwarz-transparent.png');
    const filePath = fs.existsSync(publicFile) ? publicFile : distFile;
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Datei nicht gefunden.');
      return;
    }
    res.download(filePath, 'fm-studio-logo-schwarz-transparent.png');
  });

  app.use((req, res, next) => {
    if (!req.path.startsWith('/api/')) {
      res.setHeader('X-Robots-Tag', 'index, follow');
    }
    next();
  });

  const publicAssetsPath = path.resolve(process.cwd(), 'public', 'assets');
  if (fs.existsSync(publicAssetsPath)) {
    app.use('/assets', express.static(publicAssetsPath, { maxAge: '1d' }));
  }

  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distPath, 'index.html'));

  if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-vite-client-ws',
          enforce: 'post',
          transform(code: string, id: string) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code.replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR disabled: WebSocket connect skipped */'
              );
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
