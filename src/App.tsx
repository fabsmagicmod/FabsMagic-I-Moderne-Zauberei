import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useMotionTemplate } from 'motion/react';
import { 
  Sparkles, Wand2, Calendar, Mail, Phone, MapPin, Award, Star, Users, 
  ChevronRight, Play, X, Menu, CheckCircle2, 
  Flame, ShieldCheck, Heart, Building2, PartyPopper, Gift, Snowflake, Compass, Eye,
  Video, Image as ImageIcon, ChevronDown, ChevronUp, Plus, Trash2, Clock
} from 'lucide-react';
import { onAuthStateChanged, sendEmailVerification, signInWithEmailAndPassword, signOut, type User } from '@firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from '@firebase/firestore';
import {
  ADMIN_EMAIL,
  OperationType,
  VALID_SHOW_STATUSES,
  YOUTUBE_ID_REGEX,
  auth,
  db,
  handleFirestoreError,
  sanitizeUrl,
} from './firebase';

const LOGO_SRC = '/fabsmagic-logo-weihnachtsmuetze.png';

function MagicLogo({ className = 'h-10 sm:h-12', onClick }: { className?: string; onClick?: () => void }) {
  const [hovered, setHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 220, damping: 24 });
  const smoothY = useSpring(pointerY, { stiffness: 220, damping: 24 });

  const backAura = useMotionTemplate`radial-gradient(95px circle at ${smoothX}px ${smoothY}px, rgba(96, 165, 250, 0.42), rgba(251, 191, 36, 0.14) 50%, transparent 78%)`;
  const maskedHighlight = useMotionTemplate`radial-gradient(64px circle at ${smoothX}px ${smoothY}px, rgba(255, 255, 255, 0.9), rgba(147, 197, 253, 0.45) 48%, transparent 78%)`;

  const updatePointer = (clientX: number, clientY: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    pointerX.set(clientX - rect.left);
    pointerY.set(clientY - rect.top);
  };

  const maskStyle: React.CSSProperties = {
    WebkitMaskImage: `url('${LOGO_SRC}')`,
    maskImage: `url('${LOGO_SRC}')`,
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    maskPosition: 'center',
  };

  return (
    <motion.div
      ref={containerRef}
      onClick={onClick}
      onPointerEnter={(e) => {
        updatePointer(e.clientX, e.clientY);
        setHovered(true);
      }}
      onPointerMove={(e) => {
        updatePointer(e.clientX, e.clientY);
        if (!hovered) setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (t) updatePointer(t.clientX, t.clientY);
        setHovered(true);
      }}
      onTouchMove={(e) => {
        const t = e.touches[0];
        if (t) updatePointer(t.clientX, t.clientY);
      }}
      onTouchEnd={() => setTimeout(() => setHovered(false), 800)}
      whileHover={{ scale: 1.04 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`relative inline-flex items-center shrink-0 select-none ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {/* Ambient cursor-following halo behind logo */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-full blur-md transition-opacity duration-300"
        style={{
          background: backAura,
          opacity: hovered ? 1 : 0,
        }}
      />

      {/* Base Logo Image */}
      <motion.img
        src={LOGO_SRC}
        alt="FabsMagic Logo"
        animate={{
          filter: hovered
            ? 'drop-shadow(0 0 12px rgba(96, 165, 250, 0.55)) drop-shadow(0 0 22px rgba(251, 191, 36, 0.2)) brightness(1.1)'
            : 'drop-shadow(0 0 0px rgba(96, 165, 250, 0)) brightness(1)',
        }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className={`${className} w-auto object-contain relative z-10 shrink-0`}
      />

      {/* Masked Gloss & Specular Highlight Layer (strictly clipped to logo strokes) */}
      <div
        aria-hidden="true"
        style={maskStyle}
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      >
        {/* Interactive pointer-tracking specular sheen */}
        <motion.div
          className="absolute inset-0 transition-opacity duration-300 mix-blend-screen"
          style={{
            background: maskedHighlight,
            opacity: hovered ? 0.9 : 0,
          }}
        />

        {/* High-gloss diagonal light sweep across logo */}
        <motion.div
          className="absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-24deg]"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.18) 35%, rgba(255,255,255,0.95) 50%, rgba(191,219,254,0.45) 65%, transparent 100%)',
          }}
          initial={{ x: '-120%', opacity: 0 }}
          animate={
            hovered
              ? { x: '420%', opacity: [0, 1, 0.9, 0] }
              : { x: '-120%', opacity: 0 }
          }
          transition={{ duration: 0.9, ease: 'easeInOut' }}
        />
      </div>
    </motion.div>
  );
}

const TAB_TO_ROUTE: Record<string, string> = {
  startseite: '/',
  anaesse: '/anlaesse',
  programme: '/programme',
  grossillusionsshow: '/grossillusionsshow',
  zauberworkshop: '/zauberworkshop',
  impressionen: '/impressionen',
  'ueber-mich': '/ueber-fabsmagic',
  kontakt: '/kontakt',
  termine: '/termine',
};

const ROUTE_TO_TAB: Record<string, { tab: string; impressionSub?: 'galerie' | 'videos'; aboutSub?: 'bio' | 'jugendmeisterschaft' | 'mzvd' }> = {
  '/': { tab: 'startseite' },
  '/anlaesse': { tab: 'anaesse' },
  '/programme': { tab: 'programme' },
  '/grossillusionsshow': { tab: 'grossillusionsshow' },
  '/zauberworkshop': { tab: 'zauberworkshop' },
  '/impressionen': { tab: 'impressionen', impressionSub: 'galerie' },
  '/impressionen/videos': { tab: 'impressionen', impressionSub: 'videos' },
  '/ueber-fabsmagic': { tab: 'ueber-mich', aboutSub: 'bio' },
  '/kontakt': { tab: 'kontakt' },
  '/termine': { tab: 'termine' },
};

const parseInitialRoute = () => {
  if (typeof window === 'undefined') return { tab: 'startseite', impressionSub: 'galerie' as const, aboutSub: 'bio' as const };
  const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const match = ROUTE_TO_TAB[cleanPath];
  return {
    tab: match?.tab || 'startseite',
    impressionSub: match?.impressionSub || ('galerie' as const),
    aboutSub: match?.aboutSub || ('bio' as const),
  };
};

export default function App() {
  const initialRoute = parseInitialRoute();
  const [activeTab, setActiveTab] = useState<string>(initialRoute.tab);
  const [impressionSubTab, setImpressionSubTab] = useState<'galerie' | 'videos'>(initialRoute.impressionSub);
  const [aboutSubTab, setAboutSubTab] = useState<'bio' | 'jugendmeisterschaft' | 'mzvd'>(initialRoute.aboutSub);
  const [programFilter, setProgramFilter] = useState<'alle' | 'kinder' | 'familien' | 'erwachsene' | 'galashows'>('alle');
  
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuTop, setMobileMenuTop] = useState(64);
  const headerRef = useRef<HTMLElement | null>(null);
  const [impressionDropdownOpen, setImpressionDropdownOpen] = useState(false);
  const [aboutDropdownOpen, setAboutDropdownOpen] = useState(false);

  // Interactive magic quote wipe/hover state
  const [quoteHovered, setQuoteHovered] = useState(false);
  const quoteRef = useRef<HTMLDivElement>(null);
  const quoteMouseX = useMotionValue(0);
  const quoteMouseY = useMotionValue(0);
  const quoteSmoothX = useSpring(quoteMouseX, { stiffness: 180, damping: 24 });
  const quoteSmoothY = useSpring(quoteMouseY, { stiffness: 180, damping: 24 });
  const quoteSpotlight = useMotionTemplate`radial-gradient(300px circle at ${quoteSmoothX}px ${quoteSmoothY}px, rgba(96, 165, 250, 0.22), rgba(251, 191, 36, 0.08) 45%, transparent 75%)`;

  const updateQuotePointer = (clientX: number, clientY: number) => {
    if (!quoteRef.current) return;
    const rect = quoteRef.current.getBoundingClientRect();
    quoteMouseX.set(clientX - rect.left);
    quoteMouseY.set(clientY - rect.top);
  };

  // Subtle Top Header Stage Spotlight ("Scheinwerfer Spot" – independent of mouse pointer)
  const [headerScrolling, setHeaderScrolling] = useState(false);
  const [isScrolledPastTop, setIsScrolledPastTop] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [illusionSweepKey, setIllusionSweepKey] = useState(0);
  const headerScrollTimerRef = useRef<number | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setHeaderScrolling(true);
      setIsScrolledPastTop(y > 16);
      setShowScrollTop(y > 480);
      if (headerScrollTimerRef.current) window.clearTimeout(headerScrollTimerRef.current);
      headerScrollTimerRef.current = window.setTimeout(() => {
        setHeaderScrolling(false);
      }, 900);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (headerScrollTimerRef.current) window.clearTimeout(headerScrollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const updateTop = () => {
      if (headerRef.current) {
        const rect = headerRef.current.getBoundingClientRect();
        setMobileMenuTop(Math.max(48, Math.round(rect.bottom)));
      }
      if (window.innerWidth >= 1280) {
        setMobileMenuOpen(false);
      }
    };

    updateTop();
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };

    window.addEventListener('resize', updateTop);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('resize', updateTop);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number>(0);
  const [showreelOpen, setShowreelOpen] = useState(false);

  const galleryImages = [
    '/assets/aistudio/Galerie_1_c6b2ba0e.jpg',
    '/assets/aistudio/Galerie_2_5a55b5ac.jpg',
    '/assets/aistudio/Galerie_3_e12e2453.jpg',
    '/assets/aistudio/Galerie_4_40e1da78.jpg',
    '/assets/aistudio/Galerie_5_710c946a.jpg',
    '/assets/aistudio/Galerie_6_09a71da1.jpg',
    '/assets/aistudio/Galerie_7_bb936caf.jpg',
    '/assets/aistudio/Gallerie_8_b19eeb8a.jpg',
    '/assets/aistudio/IMG_9292_f35ceaa6.jpeg',
    '/assets/aistudio/IMG_9291_73e4d4a6.jpeg',
    '/assets/aistudio/IMG_9290_f2094c92.jpeg',
    '/assets/aistudio/DSC_0135_d7b21c98.JPG',
  ];

  const handleOpenGalleryImage = (src: string) => {
    const idx = galleryImages.indexOf(src);
    setLightboxIndex(idx >= 0 ? idx : 0);
    setSelectedImage(src);
  };

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextIdx = (lightboxIndex - 1 + galleryImages.length) % galleryImages.length;
    setLightboxIndex(nextIdx);
    setSelectedImage(galleryImages[nextIdx]);
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextIdx = (lightboxIndex + 1) % galleryImages.length;
    setLightboxIndex(nextIdx);
    setSelectedImage(galleryImages[nextIdx]);
  };

  // Admin & Edit Mode state (Firebase Email/Password Auth)
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminAuthLoading, setAdminAuthLoading] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState<string | null>(null);
  const [adminDashboardOpen, setAdminDashboardOpen] = useState(false);
  const [showsInitializedInCloud, setShowsInitializedInCloud] = useState(false);
  const [reviewsInitializedInCloud, setReviewsInitializedInCloud] = useState(false);
  const [videosInitializedInCloud, setVideosInitializedInCloud] = useState(false);
  const showsInitRef = useRef(false);
  const reviewsInitRef = useRef(false);
  const videosInitRef = useRef(false);
  const [footerModal, setFooterModal] = useState<'impressum' | 'datenschutz' | null>(null);
  const [cookieConsent, setCookieConsent] = useState<'unset' | 'necessary' | 'all'>(() => {
    const v2 = localStorage.getItem('fabsmagic_cookie_consent_v2');
    if (v2 === 'necessary' || v2 === 'all') return v2;
    return 'unset';
  });
  const [youtubeUnblocked, setYoutubeUnblocked] = useState<Record<string, boolean>>({});

  const handleSaveCookieConsent = (choice: 'necessary' | 'all') => {
    setCookieConsent(choice);
    localStorage.setItem('fabsmagic_cookie_consent_v2', choice);
    localStorage.setItem('fabsmagic_cookie_consent', 'true');
  };

  interface MagicBurstParticle {
    id: string;
    dx: number;
    dy: number;
    rotate: number;
    scale: number;
    duration: number;
    delay: number;
    isDot: boolean;
    size: number;
    color: string;
  }

  interface MagicBurst {
    id: number;
    x: number;
    y: number;
    particles: MagicBurstParticle[];
  }

  interface MagicSkyStar {
    id: string;
    left: number;
    top: number;
    size: number;
    duration: number;
    delay: number;
    isDot: boolean;
    color: string;
  }

  const [magicBursts, setMagicBursts] = useState<MagicBurst[]>([]);
  const [magicSkyStars, setMagicSkyStars] = useState<MagicSkyStar[]>([]);
  const [wandClickCount, setWandClickCount] = useState(0);
  const [magicEggActive, setMagicEggActive] = useState(false);
  const [activeWandId, setActiveWandId] = useState<string | null>(null);
  const magicEggTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (magicEggTimerRef.current) {
        window.clearTimeout(magicEggTimerRef.current);
      }
    };
  }, []);



  const triggerWandEasterEgg = (e: React.MouseEvent<HTMLButtonElement>, progId: string) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    const burstId = Date.now() + Math.floor(Math.random() * 1000);

    // Refined quote-matched palette: champagne gold, ice blue, crisp pearl white
    const colors = ['#fde68a', '#93c5fd', '#bfdbfe', '#ffffff'];

    const particles: MagicBurstParticle[] = Array.from({ length: 18 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.28;
      const distance = 42 + Math.random() * 98;
      const isDot = i % 3 !== 0;
      return {
        id: `${burstId}-p-${i}`,
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance - 18,
        rotate: (Math.random() - 0.5) * 120,
        scale: 0.7 + Math.random() * 0.65,
        duration: 1.2 + Math.random() * 0.7,
        delay: Math.random() * 0.14,
        isDot,
        size: isDot ? 3 + Math.random() * 3 : 9 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
      };
    });

    const newSkyStars: MagicSkyStar[] = Array.from({ length: 24 }, (_, i) => {
      const isDot = i % 4 !== 0;
      return {
        id: `${burstId}-s-${i}`,
        left: 6 + Math.random() * 88,
        top: 8 + Math.random() * 82,
        size: isDot ? 3 + Math.random() * 3.5 : 10 + Math.random() * 6,
        duration: 2.3 + Math.random() * 1.3,
        delay: Math.random() * 0.6,
        isDot,
        color: colors[Math.floor(Math.random() * colors.length)],
      };
    });

    setMagicBursts((prev) => [...prev, { id: burstId, x: originX, y: originY, particles }]);
    setMagicSkyStars(newSkyStars);
    setWandClickCount((prev) => prev + 1);
    setActiveWandId(progId);
    setMagicEggActive(true);

    window.setTimeout(() => {
      setActiveWandId((curr) => (curr === progId ? null : curr));
    }, 750);

    window.setTimeout(() => {
      setMagicBursts((prev) => prev.filter((b) => b.id !== burstId));
    }, 2200);

    if (magicEggTimerRef.current) {
      window.clearTimeout(magicEggTimerRef.current);
    }
    magicEggTimerRef.current = window.setTimeout(() => {
      setMagicEggActive(false);
      setMagicSkyStars([]);
    }, 3600);
  };



  const parseShowDateValue = (dateStr: string) => {
    const monthMap: Record<string, number> = {
      Jan: 1, Feb: 2, Mär: 3, Mrz: 3, Apr: 4, Mai: 5, Jun: 6,
      Jul: 7, Aug: 8, Sep: 9, Okt: 10, Nov: 11, Dez: 12,
    };
    const parts = (dateStr || '').replace(/\./g, ' ').trim().split(/\s+/);
    if (parts.length >= 3) {
      const day = parseInt(parts[0], 10) || 1;
      const monthNumeric = parseInt(parts[1], 10);
      const month = !Number.isNaN(monthNumeric) ? monthNumeric : (monthMap[parts[1]] || 1);
      const year = parseInt(parts[2], 10) || 2026;
      return new Date(year, month - 1, day).getTime();
    }
    return 0;
  };

  interface ShowItem {
    id: string;
    title: string;
    date: string;
    time: string;
    location: string;
    status: string;
    description: string;
    ticketUrl: string;
  }

  const [termineList, setTermineList] = useState<ShowItem[]>(() => {
    const legacyDummyKeys = new Set([
      '1|Gala der Illusionen – Jubiläumsshow|15. Nov 2026',
      '2|Magie & Mentalismus im Advent|02. Dez 2026',
      '3|Geheimnisse der Wahrnehmung – Live Tour|14. Jan 2027',
    ]);
    let list: ShowItem[] = [];
    const saved = localStorage.getItem('fabsmagic_termine_list');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          list = parsed.filter(
            (item) => !legacyDummyKeys.has(`${item?.id}|${item?.title}|${item?.date}`)
          );
          if (list.length !== parsed.length) {
            localStorage.setItem('fabsmagic_termine_list', JSON.stringify(list));
          }
        }
      } catch (e) {}
    }
    return list.sort((a, b) => parseShowDateValue(a.date) - parseShowDateValue(b.date));
  });

  const [selectedShowDetails, setSelectedShowDetails] = useState<ShowItem | null>(null);
  const [adminTab, setAdminTab] = useState<'uebersicht' | 'termine' | 'texte' | 'programmeTab' | 'videosTab' | 'bilder' | 'anfragen' | 'bewertungenTab' | 'seosettings'>('uebersicht');

  const [customTexts, setCustomTexts] = useState<Record<string, { label: string; title: string; subtitle: string; desc: string }>>(() => {
    const defaults = {
      startseite: { label: 'Startseite', title: '„The noblest art is that of making others happy“', subtitle: 'live erleben', desc: '„Die höchste Form der Kunst ist die, andere glücklich zu machen“' },
      anaesse: { label: 'Anlässe', title: 'Für jeden Moment das passende Highlight', subtitle: 'Anlässe', desc: 'Jede Show von FabsMagic ist einzigartig und perfekt auf den jeweiligen Anlass abgestimmt. Es gibt nichts Schöneres, als Menschen durch Zauberei zum Staunen und Lachen zu bringen und in verblüffte Augen zu sehen.' },
      programme: { label: 'Programme', title: 'Die Show-Programme', subtitle: 'Repertoire', desc: 'Entdecken Sie maßgeschneiderte Darbietungen für jedes Publikum und jede Altersgruppe.' },
      grossillusionsshow: { label: 'NEU Großillusionsshow', title: 'Großillusionsshow', subtitle: 'Las-Vegas-Großillusionsshow', desc: 'Mit der spektakulären Las-Vegas-Großillusionsshow bringt FabsMagic die Faszination der ganz großen Bühne direkt auf Ihr Event.' },
      zauberworkshop: { label: 'NEU Zauberworkshop', title: 'Der interaktive Zauberworkshop „Magische Momente erschaffen“', subtitle: 'Zauberworkshop', desc: 'Lernen Sie die Kunst der Zauberei von Grund auf mit echten Zaubertricks und Illusionen.' },
      impressionen: { label: 'Impressionen', title: 'Impressionen & Momente', subtitle: 'Galerie & Videos', desc: 'Erleben Sie magische Augenblicke in Bildern und Videos.' },
      'ueber-mich': { label: 'Über FabsMagic', title: 'Über FabsMagic – Fabian Stucky', subtitle: 'Biografie & Erfolge', desc: 'Der Zauberkünstler aus Leidenschaft.' },
      kontakt: { label: 'Kontakt', title: 'Kontakt & Showanfragen', subtitle: 'Unverbindlich anfragen', desc: 'Buchen Sie FabsMagic für Ihr unvergessliches Event.' },
      termine: { label: 'Termine', title: 'Termine & Live-Shows', subtitle: 'Live on Stage', desc: 'Öffentliche Auftritte und Live-Shows von FabsMagic.' }
    };
    const saved = localStorage.getItem('fabsmagic_custom_texts');
    if (saved) {
      try {
        return { ...defaults, ...JSON.parse(saved) };
      } catch {}
    }
    return defaults;
  });

  const [customMenuImages, setCustomMenuImages] = useState<Record<string, string>>(() => {
    const newStartseiteImg = '/assets/aistudio/Bild_02.12.26_um_16.27_3f5d4d8b.jpeg';
    const saved = localStorage.getItem('fabsmagic_custom_menu_images');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (
          !parsed.startseite ||
          parsed.startseite.includes('238DBADC-E01C-42C3-AA70-057856D1CA60') ||
          parsed.startseite.includes('Bild_02.12.26_um_16.27_88043676')
        ) {
          parsed.startseite = newStartseiteImg;
          localStorage.setItem('fabsmagic_custom_menu_images', JSON.stringify(parsed));
        }
        return parsed;
      } catch (e) {}
    }
    return {
      startseite: newStartseiteImg,
      anaesse: '/assets/aistudio/Hochzeiten_und_Geburtstage_b0b71801.jpg',
      programme: '/assets/aistudio/Magische_Momente_Zaubershow_f_r_Erwachsene_ee87c467.jpg',
      grossillusionsshow: '/assets/aistudio/Gro_illusionsshow_1_24904569.jpg',
      zauberworkshop: '/assets/aistudio/Kindershows_4922fe54.jpg',
      impressionen: '/assets/aistudio/Galerie_1_c6b2ba0e.jpg',
      'ueber-mich': '/assets/aistudio/_ber_Mich_96ce5c5d.jpg',
      kontakt: '/assets/aistudio/Moderation___Galashows_b2108449.jpg',
      termine: '/assets/aistudio/Firmenfeiern_790aa519.jpg',
    };
  });

  interface InquiryItem {
    id: string;
    name: string;
    email: string;
    phone: string;
    date: string;
    message: string;
    createdAt: string;
  }

  const [inquiriesList, setInquiriesList] = useState<InquiryItem[]>(() => {
    const saved = localStorage.getItem('fabsmagic_inquiries');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: '1', name: 'Maximilian Schmidt', email: 'max@example.com', phone: '0170 1234567', date: '2026-11-20', message: 'Buchungsanfrage für eine Firmenfeier in Frankfurt mit Großillusionen.', createdAt: '07. Nov 2026' }
    ];
  });

  const [siteSettings, setSiteSettings] = useState<{
    siteName: string;
    seoTitle: string;
    metaDescription: string;
    maintenanceMode: boolean;
    onlineStatus: boolean;
    showTermineMenu: boolean;
    streetAddress: string;
    cityPostal: string;
    taxNote: string;
  }>(() => {
    const defaults = {
      siteName: 'FabsMagic – Zauberkünstler Deutschland & Illusionist',
      seoTitle: 'FabsMagic – Zauberkünstler Deutschland & Illusionist',
      metaDescription: 'FabsMagic (Fabian Stucky): Ihr Zauberkünstler & Illusionist in Deutschland für Firmenfeiern, Galas, Hochzeiten, Großillusionen, Kinderzaubershows & Workshops.',
      maintenanceMode: false,
      onlineStatus: true,
      showTermineMenu: true,
      streetAddress: '',
      cityPostal: '',
      taxNote: 'Kleinunternehmer gemäß § 19 UStG (keine Ausweisung der Umsatzsteuer)'
    };
    const saved = localStorage.getItem('fabsmagic_site_settings');
    if (saved) {
      try { return { ...defaults, ...JSON.parse(saved) }; } catch (e) {}
    }
    return defaults;
  });

  interface ReviewItem {
    id: string;
    author: string;
    occasion: string;
    rating: number;
    text: string;
    date: string;
  }

  const [reviewsList, setReviewsList] = useState<ReviewItem[]>(() => {
    const defaultReviews: ReviewItem[] = [
      {
        id: '1',
        author: 'Julia S.',
        occasion: 'Kundenbewertung',
        rating: 5,
        text: 'Fabs Magic ist toll! Er zieht sein Publikum in den Bann, ist charismatisch und humorvoll. Fabian kann auch toll mit Kindern umgehen und seine Tricks sind natürlich Klasse!',
        date: ''
      },
      {
        id: '2',
        author: 'Vanessa U.',
        occasion: 'Kundenbewertung',
        rating: 5,
        text: 'Definitiv zu empfehlen und einfach nur WOW! Fabian bezieht die Kinder so toll mit ein und die Show ist auch Mega. Auch für Erwachsene sehr interessant und magisch anzusehen.',
        date: ''
      },
      {
        id: '3',
        author: 'Hanna L.',
        occasion: 'Kundenbewertung',
        rating: 5,
        text: 'Die Show war voller Überraschungen, Humor und verblüffender Tricks, wir standen mehrmals sprachlos da. Professionell, sympathisch und absolut empfehlenswert!',
        date: ''
      },
      {
        id: '4',
        author: 'Ric B.',
        occasion: 'Kundenbewertung',
        rating: 5,
        text: 'Ein junger unglaublich sympathischer Mensch. Seine Show hat nicht nur den Kindern sehr gut gefallen sondern auch uns Erwachsenen einen tollen Abend bereitet. Danke dafür!',
        date: ''
      }
    ];
    const saved = localStorage.getItem('fabsmagic_reviews_list');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return defaultReviews;
  });

  const [newReviewAuthor, setNewReviewAuthor] = useState('');
  const [newReviewOccasion, setNewReviewOccasion] = useState('');
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewDate, setNewReviewDate] = useState('');
  const [newReviewText, setNewReviewText] = useState('');
  const [editingReview, setEditingReview] = useState<ReviewItem | null>(null);

  const cloudShowsDocsRef = useRef<ShowItem[] | null>(null);
  const cloudReviewsDocsRef = useRef<ReviewItem[] | null>(null);
  const cloudVideosDocsRef = useRef<VideoItem[] | null>(null);

  const toValidDocId = (rawId: string) => {
    const cleaned = (rawId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    return cleaned || Date.now().toString();
  };

  const extractYoutubeId = (raw: string) => {
    const trimmed = (raw || '').trim();
    if (YOUTUBE_ID_REGEX.test(trimmed)) return trimmed;
    try {
      const url = new URL(trimmed);
      const vParam = url.searchParams.get('v');
      if (vParam && YOUTUBE_ID_REGEX.test(vParam)) return vParam;
      const seg = url.pathname.split('/').filter(Boolean).pop() || '';
      if (YOUTUBE_ID_REGEX.test(seg)) return seg;
    } catch {
      // ignore non-URL inputs
    }
    return '';
  };

  const toShowDocPayload = (item: ShowItem) => {
    const safeStatus = (VALID_SHOW_STATUSES as readonly string[]).includes(item.status)
      ? item.status
      : 'Tickets verfügbar';
    return {
      title: (item.title || 'Live-Show').trim().slice(0, 200),
      date: (item.date || '').trim().slice(0, 60),
      time: (item.time || '').trim().slice(0, 60),
      location: (item.location || '').trim().slice(0, 200),
      status: safeStatus,
      description: (item.description || '').trim().slice(0, 2000),
      ticketUrl: sanitizeUrl(item.ticketUrl || '').slice(0, 500),
      updatedAt: serverTimestamp(),
    };
  };

  const toReviewDocPayload = (item: ReviewItem) => ({
    author: (item.author || 'Kunde').trim().slice(0, 120),
    occasion: (item.occasion || '').trim().slice(0, 120),
    rating: Math.min(5, Math.max(1, Math.round(Number(item.rating) || 5))),
    text: (item.text || '').trim().slice(0, 2000),
    date: (item.date || '').trim().slice(0, 60),
    updatedAt: serverTimestamp(),
  });

  const toVideoDocPayload = (item: VideoItem) => ({
    title: (item.title || 'Video').trim().slice(0, 200),
    youtubeId: extractYoutubeId(item.youtubeId) || 'UqPFrq-hhvo',
    description: (item.description || '').trim().slice(0, 1000),
    updatedAt: serverTimestamp(),
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      const isAuthorized =
        Boolean(user) &&
        user!.emailVerified === true &&
        (user!.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();
      setIsAdminLoggedIn(isAuthorized);
      if (!isAuthorized) {
        setAdminDashboardOpen(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubSiteContent = onSnapshot(
      doc(db, 'site_content', 'main'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (typeof data.showsInitialized === 'boolean') {
          showsInitRef.current = data.showsInitialized;
          setShowsInitializedInCloud(data.showsInitialized);
          if (data.showsInitialized && cloudShowsDocsRef.current !== null) {
            setTermineList(cloudShowsDocsRef.current);
          }
        }
        if (typeof data.reviewsInitialized === 'boolean') {
          reviewsInitRef.current = data.reviewsInitialized;
          setReviewsInitializedInCloud(data.reviewsInitialized);
          if (data.reviewsInitialized && cloudReviewsDocsRef.current !== null) {
            setReviewsList(cloudReviewsDocsRef.current);
          }
        }
        if (typeof data.videosInitialized === 'boolean') {
          videosInitRef.current = data.videosInitialized;
          setVideosInitializedInCloud(data.videosInitialized);
          if (data.videosInitialized && cloudVideosDocsRef.current !== null) {
            setVideosList(cloudVideosDocsRef.current);
          }
        }
        if (data.siteSettings && typeof data.siteSettings === 'object') {
          setSiteSettings((prev) => ({ ...prev, ...data.siteSettings }));
        }
        if (data.customTexts && typeof data.customTexts === 'object') {
          setCustomTexts((prev) => ({ ...prev, ...data.customTexts }));
        }
        if (data.customMenuImages && typeof data.customMenuImages === 'object') {
          setCustomMenuImages((prev) => ({ ...prev, ...data.customMenuImages }));
        }
        if (data.grossIllusionContent && typeof data.grossIllusionContent === 'object') {
          setGrossIllusionContent((prev) => ({ ...prev, ...data.grossIllusionContent }));
        }
        if (data.bioContent && typeof data.bioContent === 'object') {
          setBioContent((prev) => ({ ...prev, ...data.bioContent }));
        }
        if (Array.isArray(data.programsList) && data.programsList.length > 0) {
          setProgramsList(data.programsList as ProgramItem[]);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'site_content/main');
      }
    );

    const unsubShows = onSnapshot(
      query(collection(db, 'shows'), limit(50)),
      (snap) => {
        const items: ShowItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || ''),
              date: String(data.date || ''),
              time: String(data.time || ''),
              location: String(data.location || ''),
              status: String(data.status || 'Tickets verfügbar'),
              description: String(data.description || ''),
              ticketUrl: String(data.ticketUrl || ''),
            };
          })
          .sort((a, b) => parseShowDateValue(a.date) - parseShowDateValue(b.date));
        cloudShowsDocsRef.current = items;
        if (items.length > 0 || showsInitRef.current) {
          setTermineList(items);
          localStorage.setItem('fabsmagic_termine_list', JSON.stringify(items));
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'shows');
      }
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), limit(50)),
      (snap) => {
        const items: ReviewItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            author: String(data.author || ''),
            occasion: String(data.occasion || ''),
            rating: typeof data.rating === 'number' ? data.rating : 5,
            text: String(data.text || ''),
            date: String(data.date || ''),
          };
        });
        cloudReviewsDocsRef.current = items;
        if (items.length > 0 || reviewsInitRef.current) {
          setReviewsList(items);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'reviews');
      }
    );

    const unsubVideos = onSnapshot(
      query(collection(db, 'videos'), limit(50)),
      (snap) => {
        const items: VideoItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            youtubeId: String(data.youtubeId || ''),
            description: String(data.description || ''),
          };
        });
        cloudVideosDocsRef.current = items;
        if (items.length > 0 || videosInitRef.current) {
          setVideosList(items);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'videos');
      }
    );

    return () => {
      unsubSiteContent();
      unsubShows();
      unsubReviews();
      unsubVideos();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !isAdminLoggedIn) return;
    const unsubInquiries = onSnapshot(
      query(collection(db, 'inquiries'), limit(50)),
      (snap) => {
        const items: InquiryItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            email: String(data.email || ''),
            phone: String(data.phone || ''),
            date: String(data.date || ''),
            message: String(data.message || ''),
            createdAt: String(data.createdAt || ''),
          };
        });
        setInquiriesList(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'inquiries');
      }
    );
    return () => unsubInquiries();
  }, [authReady, isAdminLoggedIn]);

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminLoggedIn || !newReviewAuthor.trim() || !newReviewText.trim()) return;
    const newItem: ReviewItem = {
      id: Date.now().toString(),
      author: newReviewAuthor.trim(),
      occasion: newReviewOccasion.trim() || 'Veranstaltung',
      rating: newReviewRating,
      text: newReviewText.trim(),
      date: newReviewDate.trim() || new Date().toLocaleDateString('de-DE', { month: 'short', year: 'numeric' })
    };
    const updated = [newItem, ...reviewsList];
    try {
      if (!reviewsInitRef.current) {
        const batch = writeBatch(db);
        updated.forEach((rev) => {
          batch.set(doc(db, 'reviews', toValidDocId(rev.id)), toReviewDocPayload(rev));
        });
        batch.set(doc(db, 'site_content', 'main'), {
          siteSettings,
          customTexts,
          customMenuImages,
          grossIllusionContent,
          bioContent,
          programsList,
          showsInitialized: showsInitRef.current,
          reviewsInitialized: true,
          videosInitialized: videosInitRef.current,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        reviewsInitRef.current = true;
        setReviewsInitializedInCloud(true);
      } else {
        await setDoc(doc(db, 'reviews', toValidDocId(newItem.id)), toReviewDocPayload(newItem));
      }
      setReviewsList(updated);
      localStorage.setItem('fabsmagic_reviews_list', JSON.stringify(updated));
      setNewReviewAuthor('');
      setNewReviewOccasion('');
      setNewReviewRating(5);
      setNewReviewDate('');
      setNewReviewText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'reviews');
    }
  };

  const handleDeleteReview = async (id: string) => {
    if (!isAdminLoggedIn) return;
    const updated = reviewsList.filter(r => r.id !== id);
    try {
      if (!reviewsInitRef.current) {
        const batch = writeBatch(db);
        updated.forEach((rev) => {
          batch.set(doc(db, 'reviews', toValidDocId(rev.id)), toReviewDocPayload(rev));
        });
        batch.set(doc(db, 'site_content', 'main'), {
          siteSettings,
          customTexts,
          customMenuImages,
          grossIllusionContent,
          bioContent,
          programsList,
          showsInitialized: showsInitRef.current,
          reviewsInitialized: true,
          videosInitialized: videosInitRef.current,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        reviewsInitRef.current = true;
        setReviewsInitializedInCloud(true);
      } else {
        await deleteDoc(doc(db, 'reviews', toValidDocId(id)));
      }
      setReviewsList(updated);
      localStorage.setItem('fabsmagic_reviews_list', JSON.stringify(updated));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reviews/${id}`);
    }
  };

  const handleSaveEditReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminLoggedIn || !editingReview) return;
    const updated = reviewsList.map(r => r.id === editingReview.id ? editingReview : r);
    try {
      if (!reviewsInitRef.current) {
        const batch = writeBatch(db);
        updated.forEach((rev) => {
          batch.set(doc(db, 'reviews', toValidDocId(rev.id)), toReviewDocPayload(rev));
        });
        batch.set(doc(db, 'site_content', 'main'), {
          siteSettings,
          customTexts,
          customMenuImages,
          grossIllusionContent,
          bioContent,
          programsList,
          showsInitialized: showsInitRef.current,
          reviewsInitialized: true,
          videosInitialized: videosInitRef.current,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        reviewsInitRef.current = true;
        setReviewsInitializedInCloud(true);
      } else {
        await setDoc(doc(db, 'reviews', toValidDocId(editingReview.id)), toReviewDocPayload(editingReview));
      }
      setReviewsList(updated);
      localStorage.setItem('fabsmagic_reviews_list', JSON.stringify(updated));
      setEditingReview(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reviews/${editingReview.id}`);
    }
  };

  const [grossIllusionContent, setGrossIllusionContent] = useState<{
    para1: string;
    bulletTitle: string;
    bullet1: string;
    bullet2: string;
    bullet3: string;
    para2: string;
  }>(() => {
    const defaults = {
      para1: 'Mit der spektakulären Las-Vegas-Großillusionsshow bringt FabsMagic die Faszination der ganz großen Bühne direkt auf Ihr Event.',
      bulletTitle: 'Große Illusionen, wie man sie sonst nur aus dem Fernsehen oder von den großen Bühnen aus Amerika kennt:',
      bullet1: 'Menschen erscheinen und verschwinden',
      bullet2: 'Personen werden scheinbar geschrumpft',
      bullet3: 'Die Assistentin durchquert einen überdimensionalen, sich drehenden Ventilator',
      para2: 'Diese Show lebt nicht nur von den Effekten, sondern vor allem von der Inszenierung. Musik, Licht und perfektes Timing sorgen dafür, dass Ihr Publikum von Anfang bis Ende gefesselt sein wird.'
    };
    const saved = localStorage.getItem('fabsmagic_gross_illusion_content');
    if (saved) {
      try { 
        const parsed = JSON.parse(saved);
        parsed.para1 = defaults.para1;
        parsed.bullet3 = defaults.bullet3;
        localStorage.setItem('fabsmagic_gross_illusion_content', JSON.stringify(parsed));
        return parsed;
      } catch (e) {}
    }
    return defaults;
  });

  type AudienceGroup = 'kinder' | 'familien' | 'erwachsene' | 'galashows';

  interface ProgramItem {
    id: string;
    title: string;
    category: string;
    duration: string;
    text: string;
    img: string;
    championshipLogo?: string;
    audienceGroups: AudienceGroup[];
    detailsTab?: string;
    detailsLabel?: string;
  }

  const [programsList, setProgramsList] = useState<ProgramItem[]>(() => {
    const defaults: ProgramItem[] = [
      {
        id: '8',
        title: 'Großillusionsshow',
        category: 'Firmenfeiern, Galashows & Varieté',
        duration: '8-10 Minuten',
        text: 'Mit originalen Großillusionen aus Las Vegas, beeindruckenden Effekten und einer spektakulären Musikinszenierung bringt FabsMagic echtes Las-Vegas-Feeling auf die Bühne. Menschen erscheinen und verschwinden, werden scheinbar geschrumpft und erleben unglaubliche Illusionen. Eine Show voller Spannung, visueller Highlights und überraschender Momente, die das Publikum von Anfang bis Ende begeistert.',
        img: '/assets/aistudio/IMG_7872_1b5945c3.JPG',
        audienceGroups: ['galashows'],
        detailsTab: 'grossillusionsshow',
        detailsLabel: 'Mehr erfahren',
      },
      {
        id: '1',
        title: 'Magische Momente - Zaubershow für Erwachsene',
        category: 'Erwachsene & Jugendliche',
        duration: '40 bis 45 Minuten',
        text: 'Die Zaubershow „Magische Momente“ entführt die Erwachsenen in die bedeutsame Mentalmagie und moderne Zauberkunst mit verblüffenden Tricks, die zum Nachdenken anregen.',
        img: '/assets/aistudio/Bild_03.12.26_um_12.01_de954499.jpeg',
        audienceGroups: ['erwachsene'],
      },
      {
        id: '2',
        title: 'Kunterbunt - Familienzaubershow',
        category: 'Für die ganze Familie',
        duration: '35 bis 40 Minuten',
        text: 'In der Zaubershow „Kunterbunt“ für die ganze Familie, wechseln sich aus einem umfangreichen und vielseitigen Zaubersortiment faszinierende Zaubertricks für das große und kleine Publikum ab.',
        img: '/assets/aistudio/14_IMG_8432_resized-1536x1024_7fbac667.jpg',
        audienceGroups: ['familien'],
      },
      {
        id: '3',
        title: 'Kindertraum - Kinderzaubershow',
        category: 'Kindergarten & Grundschule',
        duration: '35 bis 40 Minuten',
        text: '„Kindertraum“ ist eine zauberhafte Vorstellung, speziell für kleine Entdecker vom Kindergarten- bis zum Grundschulalter. Hier werden die Illusionen in aufregenden Geschichten vorgeführt, um die Fantasie der Kinder zu entfalten und sie auf eine abenteuerliche Reise in die Welt der Magie mitzunehmen. Die Zaubertricks sind kunstvoll inszeniert, mit Seilen, Tüchern, Ringen und vielen weiteren faszinierenden Requisiten. So erscheinen zum Beispiel Gummibärchen aus einem tosenden Feuer, was die kleinen Zuschauer zum Staunen und Strahlen bringt.',
        img: '/assets/aistudio/9f02b65c-c878-4ddb-a4a5-9e98e24128c3_1b98c60f.jpeg',
        audienceGroups: ['kinder'],
      },
      {
        id: '4',
        title: 'Magic Christmas – Die weihnachtliche Zaubershow für die ganze Familie',
        category: 'Weihnachtsfeiern & Advent',
        duration: '40 Minuten',
        text: 'Der Zauber von Weihnachten ist immer besonders und hebt sich vom Rest des Jahres ab. Lassen Sie sich verzaubern von dieser weihnachtlichen Zaubershow, in der die Illusionen in weihnachtlichen Geschichten und verzauberten Momenten verpackt werden. Am Ende der Darbietung rieselt langsam der Schnee. Eine heimliche, winterliche Atmosphäre stellt sich ein.',
        img: '/assets/aistudio/IMG_7894_041ca241.JPG',
        audienceGroups: ['familien'],
      },
      {
        id: '5',
        title: 'Close-up Magie',
        category: 'Hautnah am Gast',
        duration: 'abhängig von Personenanzahl',
        text: 'Mit einer Mischung aus Zauberkunst und Fingerfertigkeit wird in der Close-up Magie, in einem kleinen Zuschauerkreis, genau vor den Augen und sogar in den Händen der Gäste gezaubert. Durch verblüffende Tricks direkt am Tisch oder an jedem beliebigen Ort entsteht eine unterhaltsame und zauberhafte Atmosphäre. Diese Art der Zauberkunst lässt sich bei den verschiedensten Anlässen integrieren.',
        img: '/assets/aistudio/Close-up_Magie_790aa519.jpg',
        audienceGroups: ['familien', 'erwachsene'],
      },
      {
        id: '6',
        title: 'Magische Momente erschaffen - Zauberworkshop',
        category: 'Ab 10 Jahren • Interaktiv',
        duration: '60 bis 90 Minuten',
        text: 'Der interaktive Zauberworkshop „Magische Momente erschaffen“ dauert ca. 60 bis 90 Minuten. Der Kurs beinhaltet fünf spannende Illusionen – von Kartentricks bis zur Gedankenübertragung – und zeigt den Zauberlehrlingen, wie sie mit der Zauberei beginnen können. Schritt für Schritt werden dabei einfache Grundtechniken vermittelt, die man im Handumdrehen anwenden kann. Dieser Workshop ist empfohlen ab 10 Jahren und perfekt geeignet für Kindergeburtstage, Freizeiten und Schulklassen.',
        img: '/assets/aistudio/Bild_02.12.26_um_17.18_1ad7fd65.png',
        audienceGroups: ['kinder'],
        detailsTab: 'zauberworkshop',
        detailsLabel: 'Mehr erfahren',
      },
      {
        id: '7',
        title: 'Once Upon a Memory',
        category: 'Galashows & Varieté',
        duration: '8-10 Minuten',
        text: 'In diesem besonderen Act nimmt FabsMagic das Publikum mit auf eine geheimnisvolle Reise auf den Dachboden. Dort entdeckt er eine geheimnisvolle, alte Kiste, in der sich ein ebenso rätselhaftes Fotoalbum befindet. Doch dieses Fotoalbum ist alles andere als gewöhnlich: Beim Durchblättern geschehen unerklärliche Dinge, Bilder werden lebendig und die Grenzen zwischen Erinnerung und Wirklichkeit verschwimmen. Seite für Seite entfaltet sich eine faszinierende Geschichte voller magischer Überraschungen, die schließlich in einem spektakulären und unvergesslichen Finale ihren Höhepunkt findet.',
        img: '/assets/aistudio/Bild_fd9d5fa2.jpeg',
        championshipLogo: '/assets/aistudio/2_Platz_schwarz-removebg-preview_1__049c0769.png',
        audienceGroups: ['galashows'],
      },
    ];
    const saved = localStorage.getItem('fabsmagic_programs_list');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    return defaults;
  });

  const [bioContent, setBioContent] = useState<{
    intro: string;
    p1: string;
    p2: string;
  }>(() => {
    const defaults = {
      intro: 'Fabian Stucky, bekannt als FabsMagic, ist 20 Jahre alt und hat seine große Leidenschaft in der Welt der Magie gefunden.',
      p1: 'Schon im Kindergarten, als jedes Jahr ein Zauberer zu Gast war, wurde Fabian sofort in seinen Bann gezogen. Wenn ein Assistent gesucht wurde, meldete er sich augenblicklich und wusste, dass er auch Zauberer werden wollte. Die Begeisterung war so groß, dass sofort ein Zauberkasten besorgt wurde, aus dem er sich alles eigenständig beibrachte.',
      p2: 'Das Publikum bestand anfangs aus der Familie und gelegentlichen Schulaufführungen, bis im September 2017 der erste große öffentliche Auftritt vor Publikum folgte. Seitdem folgt er seiner großen Leidenschaft auf den Bühnen.'
    };
    const saved = localStorage.getItem('fabsmagic_bio_content');
    if (saved) {
      try { 
        const parsed = JSON.parse(saved);
        parsed.intro = defaults.intro;
        parsed.p1 = defaults.p1;
        parsed.p2 = defaults.p2;
        localStorage.setItem('fabsmagic_bio_content', JSON.stringify(parsed));
        return parsed;
      } catch (e) {}
    }
    return defaults;
  });
  interface VideoItem {
    id: string;
    title: string;
    youtubeId: string;
    description: string;
  }

  const [videosList, setVideosList] = useState<VideoItem[]>(() => {
    const saved = localStorage.getItem('fabsmagic_videos_list');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: '1', title: 'FabsMagic Moderne Zauberei - Trailer', youtubeId: 'UqPFrq-hhvo', description: 'Offizieller Trailer und Showreel von Fabian Stucky (FabsMagic).' },
      { id: '2', title: 'Interview mit dem Radiosender "Das Ding"', youtubeId: 'Rem_0OQitLE', description: 'Spannendes Radio-Interview über Zauberkunst, Mindset und Live-Shows.' },
      { id: '3', title: 'Landesschau Baden-Württemberg / SWR', youtubeId: 'A8fpVkObxAk', description: 'Fernsehbericht in der SWR Landesschau über den jungen Ausnahmetalent-Zauberkünstler.' },
      { id: '4', title: 'SWR Aktuell Beitrag', youtubeId: 'y5NsR1s5RWQ', description: 'SWR Aktuell Nachrichtenbeitrag über FabsMagic.' },
    ];
  });

  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoId, setNewVideoId] = useState('');
  const [newVideoDesc, setNewVideoDesc] = useState('');

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminLoggedIn || !newVideoTitle || !newVideoId) return;
    const parsedYtId = extractYoutubeId(newVideoId);
    if (!parsedYtId) return;
    const newItem: VideoItem = {
      id: Date.now().toString(),
      title: newVideoTitle.trim(),
      youtubeId: parsedYtId,
      description: newVideoDesc.trim() || 'Live-Video von FabsMagic.'
    };
    const updated = [newItem, ...videosList];
    try {
      if (!videosInitRef.current) {
        const batch = writeBatch(db);
        updated.forEach((vid) => {
          batch.set(doc(db, 'videos', toValidDocId(vid.id)), toVideoDocPayload(vid));
        });
        batch.set(doc(db, 'site_content', 'main'), {
          siteSettings,
          customTexts,
          customMenuImages,
          grossIllusionContent,
          bioContent,
          programsList,
          showsInitialized: showsInitRef.current,
          reviewsInitialized: reviewsInitRef.current,
          videosInitialized: true,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        videosInitRef.current = true;
        setVideosInitializedInCloud(true);
      } else {
        await setDoc(doc(db, 'videos', toValidDocId(newItem.id)), toVideoDocPayload(newItem));
      }
      setVideosList(updated);
      localStorage.setItem('fabsmagic_videos_list', JSON.stringify(updated));
      setNewVideoTitle('');
      setNewVideoId('');
      setNewVideoDesc('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'videos');
    }
  };

  const handleDeleteVideo = async (id: string) => {
    if (!isAdminLoggedIn) return;
    const updated = videosList.filter(v => v.id !== id);
    try {
      if (!videosInitRef.current) {
        const batch = writeBatch(db);
        updated.forEach((vid) => {
          batch.set(doc(db, 'videos', toValidDocId(vid.id)), toVideoDocPayload(vid));
        });
        batch.set(doc(db, 'site_content', 'main'), {
          siteSettings,
          customTexts,
          customMenuImages,
          grossIllusionContent,
          bioContent,
          programsList,
          showsInitialized: showsInitRef.current,
          reviewsInitialized: reviewsInitRef.current,
          videosInitialized: true,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        videosInitRef.current = true;
        setVideosInitializedInCloud(true);
      } else {
        await deleteDoc(doc(db, 'videos', toValidDocId(id)));
      }
      setVideosList(updated);
      localStorage.setItem('fabsmagic_videos_list', JSON.stringify(updated));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `videos/${id}`);
    }
  };

  const [newShowTitle, setNewShowTitle] = useState('');
  const [newShowDate, setNewShowDate] = useState('');
  const [newShowTime, setNewShowTime] = useState('');
  const [newShowLocation, setNewShowLocation] = useState('');
  const [newShowStatus, setNewShowStatus] = useState('Tickets verfügbar');
  const [newShowDescription, setNewShowDescription] = useState('');
  const [newShowTicketUrl, setNewShowTicketUrl] = useState('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  const handleDeleteInquiry = async (id: string) => {
    if (!isAdminLoggedIn) return;
    try {
      await deleteDoc(doc(db, 'inquiries', toValidDocId(id)));
      const updated = inquiriesList.filter(i => i.id !== id);
      setInquiriesList(updated);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `inquiries/${id}`);
    }
  };

  const handleSaveSiteSettings = async () => {
    if (!isAdminLoggedIn) return;
    try {
      await setDoc(doc(db, 'site_content', 'main'), {
        siteSettings,
        customTexts,
        customMenuImages,
        grossIllusionContent,
        bioContent,
        programsList,
        showsInitialized: showsInitRef.current,
        reviewsInitialized: reviewsInitRef.current,
        videosInitialized: videosInitRef.current,
        updatedAt: serverTimestamp(),
      });
      localStorage.setItem('fabsmagic_site_settings', JSON.stringify(siteSettings));
      setSaveSuccessMsg('Einstellungen & SEO erfolgreich für alle Geräte veröffentlicht!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'site_content/main');
    }
  };

  const handlePasswordAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPasswordInput.trim()) return;
    setAdminAuthLoading(true);
    setAdminLoginError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, adminPasswordInput);
      const userEmail = (cred.user.email || '').toLowerCase();
      if (userEmail !== ADMIN_EMAIL.toLowerCase()) {
        await signOut(auth);
        setAdminLoginError('Nicht autorisiertes Konto.');
        return;
      }
      if (!cred.user.emailVerified) {
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // ignore rate-limit if verification email was recently sent
        }
        await signOut(auth);
        setAdminLoginError(`Bitte bestätige einmalig den Verifizierungslink in deinem Postfach (${ADMIN_EMAIL}) und melde dich danach erneut mit deinem Passwort an.`);
        return;
      }
      setIsAdminLoggedIn(true);
      setShowAdminLoginModal(false);
      setAdminDashboardOpen(true);
      setAdminPasswordInput('');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setAdminLoginError(`Bitte aktiviere einmalig "E-Mail/Passwort" in der Firebase Console unter Authentication → Sign-in method und lege ${ADMIN_EMAIL} unter Users an.`);
      } else if (code === 'auth/too-many-requests') {
        setAdminLoginError('Zu viele Fehlversuche. Bitte warte kurz und versuche es erneut.');
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setAdminLoginError('Falsches Passwort, Zugang verweigert.');
      } else {
        setAdminLoginError('Anmeldung fehlgeschlagen. Bitte erneut versuchen.');
      }
    } finally {
      setAdminAuthLoading(false);
    }
  };

  const handleAdminLogout = async () => {
    await signOut(auth);
    setIsAdminLoggedIn(false);
    setAdminDashboardOpen(false);
  };

  const handleSyncCurrentTermineToCloud = async () => {
    if (!isAdminLoggedIn) return;
    try {
      const batch = writeBatch(db);
      termineList.forEach((show) => {
        batch.set(doc(db, 'shows', toValidDocId(show.id)), toShowDocPayload(show));
      });
      batch.set(doc(db, 'site_content', 'main'), {
        siteSettings,
        customTexts,
        customMenuImages,
        grossIllusionContent,
        bioContent,
        programsList,
        showsInitialized: true,
        reviewsInitialized: reviewsInitRef.current,
        videosInitialized: videosInitRef.current,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showsInitRef.current = true;
      setShowsInitializedInCloud(true);
      setSaveSuccessMsg('Alle aktuellen Termine wurden unverändert für alle Geräte veröffentlicht!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'shows');
    }
  };

  const handleAddTermin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminLoggedIn || !newShowTitle || !newShowDate) return;
    const newItem: ShowItem = {
      id: Date.now().toString(),
      title: newShowTitle.trim(),
      date: newShowDate.trim(),
      time: (newShowTime || '20:00 Uhr').trim(),
      location: (newShowLocation || 'Deutschland').trim(),
      status: newShowStatus,
      description: (newShowDescription || 'Spannende Live-Show von FabsMagic.').trim(),
      ticketUrl: (newShowTicketUrl || '').trim(),
    };
    const updated = [...termineList, newItem].sort((a, b) => parseShowDateValue(a.date) - parseShowDateValue(b.date));
    try {
      if (!showsInitRef.current) {
        const batch = writeBatch(db);
        updated.forEach((show) => {
          batch.set(doc(db, 'shows', toValidDocId(show.id)), toShowDocPayload(show));
        });
        batch.set(doc(db, 'site_content', 'main'), {
          siteSettings,
          customTexts,
          customMenuImages,
          grossIllusionContent,
          bioContent,
          programsList,
          showsInitialized: true,
          reviewsInitialized: reviewsInitRef.current,
          videosInitialized: videosInitRef.current,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        showsInitRef.current = true;
        setShowsInitializedInCloud(true);
      } else {
        await setDoc(doc(db, 'shows', toValidDocId(newItem.id)), toShowDocPayload(newItem));
      }
      setTermineList(updated);
      localStorage.setItem('fabsmagic_termine_list', JSON.stringify(updated));
      setNewShowTitle('');
      setNewShowDate('');
      setNewShowTime('');
      setNewShowLocation('');
      setNewShowDescription('');
      setNewShowTicketUrl('');
      setSaveSuccessMsg('Termin erfolgreich für alle Geräte veröffentlicht!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'shows');
    }
  };

  const handleUpdateText = (section: string, field: 'label' | 'title' | 'subtitle' | 'desc', val: string) => {
    const updated = {
      ...customTexts,
      [section]: {
        ...(customTexts[section] || { label: '', title: '', subtitle: '', desc: '' }),
        [field]: val
      }
    };
    setCustomTexts(updated);
  };

  const handleUpdateMenuImage = (section: string, url: string) => {
    const updated = {
      ...customMenuImages,
      [section]: url
    };
    setCustomMenuImages(updated);
  };

  const handleSaveAllTexts = async () => {
    if (!isAdminLoggedIn) return;
    try {
      await setDoc(doc(db, 'site_content', 'main'), {
        siteSettings,
        customTexts,
        customMenuImages,
        grossIllusionContent,
        bioContent,
        programsList,
        showsInitialized: showsInitRef.current,
        reviewsInitialized: reviewsInitRef.current,
        videosInitialized: videosInitRef.current,
        updatedAt: serverTimestamp(),
      });
      localStorage.setItem('fabsmagic_custom_texts', JSON.stringify(customTexts));
      localStorage.setItem('fabsmagic_custom_menu_images', JSON.stringify(customMenuImages));
      localStorage.setItem('fabsmagic_gross_illusion_content', JSON.stringify(grossIllusionContent));
      localStorage.setItem('fabsmagic_programs_list', JSON.stringify(programsList));
      localStorage.setItem('fabsmagic_bio_content', JSON.stringify(bioContent));
      localStorage.setItem('fabsmagic_videos_list', JSON.stringify(videosList));
      setSaveSuccessMsg('Alle Änderungen erfolgreich für alle Geräte veröffentlicht!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'site_content/main');
    }
  };

  const [editingTermin, setEditingTermin] = useState<ShowItem | null>(null);

  const handleDeleteTermin = async (id: string) => {
    if (!isAdminLoggedIn) return;
    const updated = termineList.filter(s => s.id !== id);
    try {
      if (!showsInitRef.current) {
        const batch = writeBatch(db);
        updated.forEach((show) => {
          batch.set(doc(db, 'shows', toValidDocId(show.id)), toShowDocPayload(show));
        });
        batch.set(doc(db, 'site_content', 'main'), {
          siteSettings,
          customTexts,
          customMenuImages,
          grossIllusionContent,
          bioContent,
          programsList,
          showsInitialized: true,
          reviewsInitialized: reviewsInitRef.current,
          videosInitialized: videosInitRef.current,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        showsInitRef.current = true;
        setShowsInitializedInCloud(true);
      } else {
        await deleteDoc(doc(db, 'shows', toValidDocId(id)));
      }
      setTermineList(updated);
      localStorage.setItem('fabsmagic_termine_list', JSON.stringify(updated));
      setSaveSuccessMsg('Termin entfernt & für alle Geräte aktualisiert!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `shows/${id}`);
    }
  };

  const handleStartEditTermin = (show: ShowItem) => {
    setEditingTermin({ ...show });
  };

  const handleSaveEditTermin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminLoggedIn || !editingTermin) return;
    const updated = termineList
      .map(s => s.id === editingTermin.id ? editingTermin : s)
      .sort((a, b) => parseShowDateValue(a.date) - parseShowDateValue(b.date));
    try {
      if (!showsInitRef.current) {
        const batch = writeBatch(db);
        updated.forEach((show) => {
          batch.set(doc(db, 'shows', toValidDocId(show.id)), toShowDocPayload(show));
        });
        batch.set(doc(db, 'site_content', 'main'), {
          siteSettings,
          customTexts,
          customMenuImages,
          grossIllusionContent,
          bioContent,
          programsList,
          showsInitialized: true,
          reviewsInitialized: reviewsInitRef.current,
          videosInitialized: videosInitRef.current,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        showsInitRef.current = true;
        setShowsInitializedInCloud(true);
      } else {
        await setDoc(doc(db, 'shows', toValidDocId(editingTermin.id)), toShowDocPayload(editingTermin));
      }
      setTermineList(updated);
      localStorage.setItem('fabsmagic_termine_list', JSON.stringify(updated));
      setEditingTermin(null);
      setSaveSuccessMsg('Termin aktualisiert & für alle Geräte veröffentlicht!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `shows/${editingTermin.id}`);
    }
  };



  // Close active modals/lightbox with Escape key & arrow navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (selectedImage !== null) {
        if (e.key === 'Escape') {
          setSelectedImage(null);
        } else if (e.key === 'ArrowLeft') {
          const nextIdx = (lightboxIndex - 1 + galleryImages.length) % galleryImages.length;
          setLightboxIndex(nextIdx);
          setSelectedImage(galleryImages[nextIdx]);
        } else if (e.key === 'ArrowRight') {
          const nextIdx = (lightboxIndex + 1) % galleryImages.length;
          setLightboxIndex(nextIdx);
          setSelectedImage(galleryImages[nextIdx]);
        }
        return;
      }
      if (e.key !== 'Escape') return;
      if (selectedShowDetails) setSelectedShowDetails(null);
      else if (footerModal) setFooterModal(null);
      else if (showAdminLoginModal) setShowAdminLoginModal(false);
      else if (editingTermin) setEditingTermin(null);
      else if (editingReview) setEditingReview(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedImage, lightboxIndex, selectedShowDetails, footerModal, showAdminLoginModal, editingTermin, editingReview]);

  // Sync URL path & browser back/forward history
  useEffect(() => {
    const targetPath =
      activeTab === 'impressionen' && impressionSubTab === 'videos'
        ? '/impressionen/videos'
        : TAB_TO_ROUTE[activeTab] || '/';
    const currentCleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (currentCleanPath !== targetPath && targetPath !== '') {
      window.history.pushState({ activeTab, impressionSubTab }, '', targetPath);
    }
  }, [activeTab, impressionSubTab]);

  useEffect(() => {
    const handlePopState = () => {
      const next = parseInitialRoute();
      setActiveTab(next.tab);
      setImpressionSubTab(next.impressionSub);
      setAboutSubTab(next.aboutSub);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Scroll to top on tab change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab, impressionSubTab, aboutSubTab]);

  // Lightweight IntersectionObserver scroll reveal (fade-in, slide-up & subtle zoom)
  useEffect(() => {
    const root = mainRef.current;
    if (!root || typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const cleanupTimers: number[] = [];
    const revealElement = (target: HTMLElement) => {
      target.dataset.reveal = 'visible';
      target.dataset.revealed = '1';
      const delayMs = parseInt(target.style.transitionDelay || '0', 10) || 0;
      const t = window.setTimeout(() => {
        delete target.dataset.reveal;
        target.style.transitionDelay = '';
      }, 640 + delayMs);
      cleanupTimers.push(t);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
            const target = entry.target as HTMLElement;
            revealElement(target);
            observer.unobserve(target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    );

    const selector = [
      '.luxury-card',
      '.luxury-img-frame',
      '.text-center.max-w-3xl',
      '.text-center.max-w-2xl',
      '#kundenbewertungen > div:first-child',
      '#grossillusion-details',
      '.max-w-4xl.mx-auto.rounded-3xl',
    ].join(', ');

    let staggerCounter = 0;
    const scanNodes = () => {
      const candidates = root.querySelectorAll<HTMLElement>(selector);
      const viewportLimit = window.innerHeight * 0.92;
      candidates.forEach((el) => {
        if (el.dataset.reveal || el.dataset.revealed === '1') return;
        const inlineStyle = el.getAttribute('style') || '';
        if (inlineStyle.includes('opacity') || inlineStyle.includes('transform')) return;
        if (el.parentElement?.closest('[data-reveal]')) return;

        const rect = el.getBoundingClientRect();
        if (rect.height === 0 && rect.width === 0) return;
        if (
          (rect.top >= -100 && rect.top <= viewportLimit) ||
          rect.top + window.scrollY <= viewportLimit
        ) {
          el.dataset.revealed = '1';
          return;
        }

        const delay = Math.min((staggerCounter % 4) * 55, 165);
        staggerCounter += 1;
        if (delay > 0) el.style.transitionDelay = `${delay}ms`;
        el.dataset.reveal = 'pending';
        observer.observe(el);
      });
    };

    scanNodes();
    const mutObserver = new MutationObserver(() => {
      window.requestAnimationFrame(scanNodes);
    });
    mutObserver.observe(root, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutObserver.disconnect();
      cleanupTimers.forEach((id) => window.clearTimeout(id));
      root.querySelectorAll<HTMLElement>('[data-reveal="pending"]').forEach((el) => {
        delete el.dataset.reveal;
        el.style.transitionDelay = '';
      });
    };
  }, [activeTab, impressionSubTab, aboutSubTab, programFilter, termineList.length, reviewsList.length]);

  // Keep SEO title, meta description, OpenGraph, canonical URL, and dynamic Schema.org JSON-LD synchronized
  useEffect(() => {
    const tabMetaMap: Record<string, { title: string; desc: string; label: string }> = {
      startseite: {
        title: siteSettings.seoTitle,
        desc: siteSettings.metaDescription,
        label: 'Startseite',
      },
      anaesse: {
        title: `Anlässe – Zauberkünstler für Firmenfeiern & Events | FabsMagic`,
        desc: `Buchen Sie FabsMagic in Deutschland, Österreich und der Schweiz für Firmenfeiern, Galashows, Events, Geburtstage, Stadtfeste und Kindergeburtstage.`,
        label: 'Anlässe',
      },
      programme: {
        title: `Programme & Zaubershows | FabsMagic Deutschland`,
        desc: `Alle Show-Programme von Zauberkünstler Fabian Stucky: Magische Momente, Close-up Magie, Familienzauber & Kinderzaubershows.`,
        label: 'Programme',
      },
      grossillusionsshow: {
        title: `Großillusionsshow – Original Illusionen aus Las Vegas | FabsMagic`,
        desc: `Spektakuläre Großillusionsshow mit Original Illusionen aus Las Vegas für große Bühnen, Galas und Stadtfeste in Deutschland.`,
        label: 'Großillusionsshow',
      },
      zauberworkshop: {
        title: `Zauberworkshop – Magische Momente erschaffen | FabsMagic`,
        desc: `Interaktiver Zauberworkshop ab 10 Jahren: Zaubertricks und Illusionen lernen für Kindergeburtstage, Schulklassen und Events.`,
        label: 'Zauberworkshop',
      },
      impressionen: {
        title: impressionSubTab === 'videos'
          ? `Videos & TV-Beiträge | FabsMagic`
          : `Impressionen & Galerie | FabsMagic Deutschland`,
        desc: `Eindrücke, Live-Videos und Bühnenfotos von Zauberkünstler und Illusionist Fabian Stucky (FabsMagic) in Deutschland.`,
        label: 'Impressionen',
      },
      'ueber-mich': {
        title: `Über FabsMagic – Fabian Stucky | MZvD & Preisträger`,
        desc: `Erfahren Sie mehr über Fabian Stucky (FabsMagic): Preisträger der Deutschen Jugendmeisterschaft und Mitglied im MZvD.`,
        label: 'Über FabsMagic',
      },
      kontakt: {
        title: `Kontakt & Showanfragen | FabsMagic Deutschland`,
        desc: `Unverbindliche Showanfragen an Zauberkünstler Fabian Stucky (FabsMagic) – in Deutschland, Österreich und der Schweiz buchbar per Telefon oder E-Mail.`,
        label: 'Kontakt',
      },
      termine: {
        title: `Termine & Live-Shows | FabsMagic Deutschland`,
        desc: `Aktuelle öffentliche Auftritte, Live-Shows und Tour-Termine von Zauberkünstler FabsMagic in Deutschland.`,
        label: 'Termine',
      },
    };
    const meta = tabMetaMap[activeTab] || tabMetaMap.startseite;
    document.title = meta.title;

    const routePath =
      activeTab === 'impressionen' && impressionSubTab === 'videos'
        ? '/impressionen/videos'
        : TAB_TO_ROUTE[activeTab] || '/';
    const canonicalHref = `${window.location.origin}${routePath}`;
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) canonicalEl.setAttribute('href', canonicalHref);

    const setMetaTag = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    setMetaTag('meta[name="description"]', meta.desc);
    setMetaTag('meta[property="og:title"]', meta.title);
    setMetaTag('meta[property="og:description"]', meta.desc);
    setMetaTag('meta[name="twitter:title"]', meta.title);
    setMetaTag('meta[name="twitter:description"]', meta.desc);

    let ogUrl = document.querySelector('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.setAttribute('content', canonicalHref);

    // Build dynamic Schema.org JSON-LD (Live Events, BreadcrumbList & Reviews)
    const monthIsoMap: Record<string, string> = {
      Jan: '01', Feb: '02', 'Mär': '03', Mrz: '03', Apr: '04', Mai: '05', Jun: '06',
      Jul: '07', Aug: '08', Sep: '09', Okt: '10', Nov: '11', Dez: '12',
    };
    const toIsoDate = (dateStr: string, timeStr: string) => {
      const parts = dateStr.replace('.', '').trim().split(/\s+/);
      if (parts.length < 3) return undefined;
      const day = parts[0].padStart(2, '0');
      const month = monthIsoMap[parts[1]] || '01';
      const year = parts[2];
      const timeMatch = timeStr.match(/(\d{1,2}):(\d{2})/);
      const hour = timeMatch ? timeMatch[1].padStart(2, '0') : '20';
      const minute = timeMatch ? timeMatch[2] : '00';
      return `${year}-${month}-${day}T${hour}:${minute}:00+01:00`;
    };

    const eventNodes = termineList
      .map((show) => {
        const startDate = toIsoDate(show.date, show.time);
        if (!startDate) return null;
        const isSoldOut = show.status.toLowerCase().includes('ausverkauft');
        const isFree = show.status.toLowerCase().includes('frei');
        return {
          '@type': 'Event',
          name: show.title,
          description: show.description,
          startDate,
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
          eventStatus: 'https://schema.org/EventScheduled',
          location: {
            '@type': 'Place',
            name: show.location,
            address: {
              '@type': 'PostalAddress',
              addressLocality: show.location,
              addressCountry: 'DE',
            },
          },
          performer: {
            '@type': 'Person',
            name: 'Fabian Stucky (FabsMagic)',
          },
          offers: {
            '@type': 'Offer',
            url: show.ticketUrl || `${window.location.origin}/termine`,
            availability: isSoldOut
              ? 'https://schema.org/SoldOut'
              : 'https://schema.org/InStock',
            ...(isFree ? { price: '0', priceCurrency: 'EUR' } : {}),
          },
        };
      })
      .filter(Boolean);

    const breadcrumbItems = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Startseite',
        item: `${window.location.origin}/`,
      },
      ...(activeTab !== 'startseite'
        ? [
            {
              '@type': 'ListItem',
              position: 2,
              name: meta.label,
              item: canonicalHref,
            },
          ]
        : []),
    ];

    const avgRating =
      reviewsList.length > 0
        ? (reviewsList.reduce((acc, r) => acc + r.rating, 0) / reviewsList.length).toFixed(1)
        : '5.0';

    const dynamicLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbItems,
        },
        ...(reviewsList.length > 0
          ? [
              {
                '@type': 'EntertainmentBusiness',
                name: 'FabsMagic – Fabian Stucky',
                url: `${window.location.origin}/`,
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: avgRating,
                  bestRating: '5',
                  worstRating: '1',
                  reviewCount: String(reviewsList.length),
                },
                review: reviewsList.map((r) => ({
                  '@type': 'Review',
                  author: { '@type': 'Person', name: r.author },
                  reviewRating: { '@type': 'Rating', ratingValue: String(r.rating), bestRating: '5' },
                  reviewBody: r.text,
                })),
              },
            ]
          : []),
        ...eventNodes,
      ],
    };

    let ldScript = document.getElementById('fabsmagic-dynamic-jsonld') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'fabsmagic-dynamic-jsonld';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify(dynamicLd);
  }, [activeTab, impressionSubTab, siteSettings.seoTitle, siteSettings.metaDescription, termineList, reviewsList]);

  const renderMenuLabel = (label: string) => {
    const match = label.match(/^(NEU):?\s+(.+)$/i);
    if (!match) return <span>{label}</span>;
    const [, neuText, restText] = match;
    return (
      <span className="inline-flex items-center gap-1 2xl:gap-1.5">
        <span
          className="relative inline-block px-1 2xl:px-1.5 py-[1px] text-[7.5px] 2xl:text-[8.5px] font-semibold uppercase tracking-[0.1em] text-red-100/95 rounded-[2px] -rotate-1 select-none"
          style={{
            background:
              'linear-gradient(135deg, rgba(153, 27, 27, 0.72) 0%, rgba(127, 29, 29, 0.76) 100%)',
            border: '1px solid rgba(248, 113, 113, 0.28)',
            boxShadow: '0 1px 4px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
          }}
        >
          {neuText.toUpperCase()}
        </span>
        <span>{restText}</span>
      </span>
    );
  };

  const navItems = [
    { id: 'startseite', label: customTexts.startseite?.label || 'Startseite' },
    { id: 'anaesse', label: customTexts.anaesse?.label || 'Anlässe' },
    { id: 'programme', label: customTexts.programme?.label || 'Programme' },
    { id: 'grossillusionsshow', label: customTexts.grossillusionsshow?.label || 'NEU Großillusionsshow' },
    { id: 'zauberworkshop', label: customTexts.zauberworkshop?.label || 'NEU Zauberworkshop' },
    { 
      id: 'impressionen', 
      label: customTexts.impressionen?.label || 'Impressionen', 
      hasDropdown: true,
      subItems: [
        { id: 'galerie', label: 'Galerie' },
        { id: 'videos', label: 'Videos' }
      ]
    },
    { 
      id: 'ueber-mich', 
      label: customTexts['ueber-mich']?.label || 'Über FabsMagic', 
      hasDropdown: true,
      subItems: [
        { id: 'bio', label: 'Über FabsMagic' },
        { id: 'jugendmeisterschaft', label: 'Jugendmeisterschaft' },
        { id: 'mzvd', label: 'MZvD' }
      ]
    },
    { id: 'kontakt', label: customTexts.kontakt?.label || 'Kontakt' },
    ...(siteSettings.showTermineMenu ? [{ id: 'termine', label: customTexts.termine?.label || 'Termine' }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 flex flex-col selection:bg-blue-500 selection:text-black">
      {/* Top Header Navigation */}
      <header ref={headerRef} className={`sticky top-0 z-50 glass-nav ${isScrolledPastTop ? 'glass-nav--scrolled border-blue-400/30' : 'border-blue-500/20'} border-b py-3 xl:py-3.5 transition-all duration-300`}>
        {/* Subtle Stage Spotlight Overlay confined strictly to the header bar (not mouse-driven) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
          <motion.div
            animate={{
              x: ['-34%', '34%', '-34%'],
              opacity: headerScrolling ? 1 : 0.72,
            }}
            transition={{
              x: { duration: 18, repeat: Infinity, ease: 'easeInOut' },
              opacity: { duration: 0.6, ease: 'easeOut' },
            }}
            className="absolute inset-0"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 320px 100px at 50% 15%, rgba(147, 197, 253, 0.10), rgba(59, 130, 246, 0.04) 50%, transparent 80%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(160px 30px at 50% 0%, rgba(255, 255, 255, 0.11), rgba(147, 197, 253, 0.04) 55%, transparent 80%)',
              }}
            />
            <div
              className="absolute bottom-0 left-0 right-0 h-px"
              style={{
                background:
                  'radial-gradient(220px circle at 50% 100%, rgba(147, 197, 253, 0.32), rgba(59, 130, 246, 0.1) 55%, transparent 82%)',
              }}
            />
          </motion.div>
        </div>

        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 xl:px-6 2xl:px-10 flex items-center justify-between gap-2 xl:gap-3 2xl:gap-4 relative z-10">
          <MagicLogo
            onClick={() => {
              setActiveTab('startseite');
              setMobileMenuOpen(false);
            }}
            className="h-10 sm:h-11 xl:h-10 2xl:h-12"
          />

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center justify-center gap-1 xl:gap-1.5 2xl:gap-2.5 relative min-w-0">
            {navItems.map((item) => {
              if (item.hasDropdown) {
                const isOpen = item.id === 'impressionen' ? impressionDropdownOpen : aboutDropdownOpen;
                const setOpen = item.id === 'impressionen' ? setImpressionDropdownOpen : setAboutDropdownOpen;
                const isActive = activeTab === item.id;
                
                return (
                  <div key={item.id} className="relative group" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
                    <a
                      href={TAB_TO_ROUTE[item.id] || '/'}
                      onClick={(e) => {
                        e.preventDefault();
                        setActiveTab(item.id);
                        if (item.id === 'impressionen') setImpressionSubTab('galerie');
                        if (item.id === 'ueber-mich') setAboutSubTab('bio');
                      }}
                      className={`relative flex items-center gap-1 text-[11.5px] xl:text-[12px] 2xl:text-[13.5px] font-medium transition-colors hover:text-white py-1.5 px-1 xl:px-1.5 whitespace-nowrap shrink-0 cursor-pointer no-underline ${
                        isActive
                          ? 'text-white font-semibold'
                          : 'text-slate-300 after:content-[""] after:absolute after:bottom-0 after:left-1.5 after:right-1.5 after:h-px after:bg-white/60 after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-300 after:origin-center'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180 text-white' : ''}`} />
                      {isActive && (
                        <motion.span
                          layoutId="nav-active-underline"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)]"
                        />
                      )}
                    </a>

                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -8, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -6, scale: 0.96 }}
                          transition={{ duration: 0.18, ease: 'easeOut' }}
                          className="absolute top-full left-1/2 -translate-x-1/2 pt-2.5 w-56 z-50"
                        >
                          <div className="p-2 bg-[#0b101b]/96 border border-blue-400/30 rounded-2xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.9)] backdrop-blur-2xl flex flex-col gap-1 ring-1 ring-white/[0.06]">
                            {item.subItems?.map((sub) => {
                              const isSelected = (item.id === 'impressionen' && impressionSubTab === sub.id) || (item.id === 'ueber-mich' && aboutSubTab === sub.id);
                              return (
                                <button
                                  key={sub.id}
                                  onClick={() => {
                                    setActiveTab(item.id);
                                    if (item.id === 'impressionen') setImpressionSubTab(sub.id as any);
                                    if (item.id === 'ueber-mich') setAboutSubTab(sub.id as any);
                                    setOpen(false);
                                  }}
                                  className={`w-full text-left px-4 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-between group/sub cursor-pointer ${
                                    isSelected && activeTab === item.id
                                      ? 'text-white font-bold'
                                      : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                                  }`}
                                >
                                  <span>{sub.label}</span>
                                  <ChevronRight className={`w-3.5 h-3.5 transition-transform group-hover/sub:translate-x-0.5 ${isSelected && activeTab === item.id ? 'text-white' : 'text-slate-500'}`} />
                                </button>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              }

              const isSignature = item.id === 'grossillusionsshow';
              const isActive = activeTab === item.id;
              return (
                <a
                  key={item.id}
                  href={TAB_TO_ROUTE[item.id] || '/'}
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveTab(item.id);
                  }}
                  className={`group/nav text-[11.5px] xl:text-[12px] 2xl:text-[13.5px] font-medium transition-colors duration-300 relative py-1.5 px-1 xl:px-1.5 whitespace-nowrap shrink-0 cursor-pointer no-underline ${
                    isActive
                      ? 'text-white font-semibold'
                      : 'text-slate-300 hover:text-white after:content-[""] after:absolute after:bottom-0 after:left-1.5 after:right-1.5 after:h-px after:bg-white/60 after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-300 after:origin-center'
                  }`}
                >
                  {isSignature && (
                    <>
                      {/* Offener, weich auslaufender goldener Schimmer ohne Kasten-Kanten */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-x-7 -inset-y-3 blur-md opacity-65 group-hover/nav:opacity-85 transition-opacity duration-500"
                        style={{
                          background:
                            'radial-gradient(ellipse 68% 62% at 50% 52%, rgba(253, 230, 138, 0.38) 0%, rgba(245, 158, 11, 0.15) 60%, transparent 82%)',
                        }}
                      />
                      {/* Weich maskierter Licht-Schimmer ohne harte Rechteck-Kanten */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-x-6 -inset-y-2.5 overflow-hidden"
                        style={{
                          maskImage:
                            'radial-gradient(ellipse 72% 66% at 50% 50%, rgba(0, 0, 0, 1) 15%, rgba(0, 0, 0, 0.35) 48%, transparent 74%)',
                          WebkitMaskImage:
                            'radial-gradient(ellipse 72% 66% at 50% 50%, rgba(0, 0, 0, 1) 15%, rgba(0, 0, 0, 0.35) 48%, transparent 74%)',
                        }}
                      >
                        <motion.span
                          className="absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-22deg] blur-[2px]"
                          style={{
                            background:
                              'linear-gradient(90deg, transparent 0%, rgba(254, 243, 199, 0.28) 50%, transparent 100%)',
                          }}
                          animate={{ x: ['-120%', '340%'] }}
                          transition={{
                            duration: 2.4,
                            repeat: Infinity,
                            repeatDelay: 4.5,
                            ease: 'easeInOut',
                          }}
                        />
                      </span>
                    </>
                  )}
                  <span
                    className={`relative z-10 transition-colors duration-300 ${
                      isActive ? 'text-white font-semibold' : 'text-slate-300 group-hover/nav:text-white'
                    }`}
                    style={
                      isActive
                        ? { textShadow: '0 0 14px rgba(255, 255, 255, 0.45)' }
                        : undefined
                    }
                  >
                    {renderMenuLabel(item.label)}
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-underline"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)]"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Header Action */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <button
              onClick={() => setActiveTab('kontakt')}
              className="luxury-btn px-3.5 py-2 xl:px-4 xl:py-2 2xl:px-5 2xl:py-2.5 rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-blue-400 hover:from-blue-500 hover:to-blue-300 text-slate-950 font-bold text-[12px] 2xl:text-sm shadow-lg shadow-blue-600/25 ring-1 ring-blue-300/30 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Show anfragen
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden p-2 rounded-xl bg-slate-800/80 border border-white/10 text-blue-400 hover:bg-slate-700 transition shrink-0 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Menü schließen' : 'Menü öffnen'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {/* Mobile Dropdown Menu (outside header so backdrop-blur doesn't trap fixed scrolling) */}
      {mobileMenuOpen && (
        <div className="xl:hidden fixed inset-x-0 bottom-0 z-40" style={{ top: `${mobileMenuTop}px` }}>
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <nav
            aria-label="Mobile Navigation"
            className="relative max-h-full overflow-y-auto overscroll-contain touch-pan-y bg-[#0b0f17]/98 border-b border-blue-500/25 pt-5 pb-8 px-6 shadow-2xl backdrop-blur-2xl rounded-b-3xl"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            <div className="flex flex-col gap-3">
              {navItems.map((item) => (
                <div key={item.id}>
                  <button
                    onClick={() => {
                      if (!item.hasDropdown) {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      } else {
                        setActiveTab(item.id);
                        if (item.id === 'impressionen') setImpressionSubTab('galerie');
                        if (item.id === 'ueber-mich') setAboutSubTab('bio');
                        setMobileMenuOpen(false);
                      }
                    }}
                    className={`w-full text-left text-base font-medium py-2.5 px-3.5 rounded-xl transition-colors flex items-center justify-between relative ${
                      activeTab === item.id
                        ? 'text-white font-semibold border border-transparent'
                        : 'text-slate-300 hover:bg-slate-800/50 hover:text-white border border-transparent'
                    }`}
                  >
                    {item.id === 'grossillusionsshow' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-y-2 -left-2 right-6 blur-md opacity-65"
                        style={{
                          background:
                            'radial-gradient(ellipse 70% 65% at 32% 50%, rgba(253, 230, 138, 0.35) 0%, rgba(245, 158, 11, 0.14) 60%, transparent 82%)',
                        }}
                      />
                    )}
                    <span
                      className={`relative z-10 ${
                        activeTab === item.id ? 'text-white font-semibold' : 'text-slate-300'
                      }`}
                      style={
                        activeTab === item.id
                          ? { textShadow: '0 0 14px rgba(255, 255, 255, 0.45)' }
                          : undefined
                      }
                    >
                      {renderMenuLabel(item.label)}
                    </span>
                    {item.hasDropdown && <ChevronDown className="w-4 h-4 relative z-10" />}
                  </button>

                  {item.hasDropdown && (
                    <div className="pl-6 pt-2 flex flex-col gap-2">
                      {item.subItems?.map((sub) => (
                        <button
                          key={sub.id}
                          onClick={() => {
                            setActiveTab(item.id);
                            if (item.id === 'impressionen') setImpressionSubTab(sub.id as any);
                            if (item.id === 'ueber-mich') setAboutSubTab(sub.id as any);
                            setMobileMenuOpen(false);
                          }}
                          className="text-left text-sm py-1.5 text-slate-400 hover:text-blue-400 transition"
                        >
                          • {sub.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <button
                onClick={() => {
                  setActiveTab('kontakt');
                  setMobileMenuOpen(false);
                }}
                className="mt-2 w-full py-3 rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-blue-400 text-slate-950 font-bold text-center shadow-lg cursor-pointer"
              >
                Show anfragen
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Main Content Area */}
      <main
        ref={mainRef}
        className={`flex-1 relative transition-colors duration-500 ${
          ({
            startseite:
              'bg-[radial-gradient(ellipse_75%_45%_at_50%_82%,rgba(30,58,138,0.16),transparent_70%),linear-gradient(180deg,#0b0f17_0%,#0d1424_72%,#080b12_100%)]',
            anaesse:
              'bg-[radial-gradient(ellipse_80%_45%_at_50%_0%,rgba(37,99,235,0.16),transparent_60%),linear-gradient(180deg,#0c1426_0%,#0a101d_55%,#080b12_100%)]',
            programme:
              'bg-[radial-gradient(ellipse_75%_45%_at_20%_0%,rgba(59,130,246,0.15),transparent_58%),radial-gradient(ellipse_65%_40%_at_85%_15%,rgba(99,102,241,0.12),transparent_60%),linear-gradient(180deg,#0d1324_0%,#090e1a_55%,#080b12_100%)]',
            grossillusionsshow:
              'bg-[radial-gradient(ellipse_75%_45%_at_50%_20%,rgba(251,191,36,0.06),transparent_60%),linear-gradient(180deg,#07090e_0%,#0e0c12_55%,#07090e_100%)]',
            zauberworkshop:
              'bg-[radial-gradient(ellipse_75%_45%_at_50%_0%,rgba(14,165,233,0.15),transparent_60%),linear-gradient(180deg,#091522_0%,#0a1019_55%,#080b12_100%)]',
            impressionen:
              'bg-[radial-gradient(ellipse_70%_45%_at_75%_0%,rgba(56,189,248,0.13),transparent_58%),radial-gradient(ellipse_60%_40%_at_20%_12%,rgba(59,130,246,0.10),transparent_55%),linear-gradient(180deg,#0c1320_0%,#0a0f18_55%,#080b12_100%)]',
            'ueber-mich':
              'bg-[radial-gradient(ellipse_70%_45%_at_30%_0%,rgba(59,130,246,0.13),transparent_55%),radial-gradient(ellipse_55%_40%_at_80%_12%,rgba(251,191,36,0.07),transparent_60%),linear-gradient(180deg,#0d1220_0%,#090d16_55%,#080b12_100%)]',
            kontakt:
              'bg-[radial-gradient(ellipse_75%_48%_at_50%_0%,rgba(37,99,235,0.16),transparent_60%),linear-gradient(180deg,#0b1426_0%,#090e18_60%,#080b12_100%)]',
            termine:
              'bg-[radial-gradient(ellipse_70%_45%_at_25%_0%,rgba(96,165,250,0.15),transparent_55%),radial-gradient(ellipse_60%_40%_at_78%_12%,rgba(30,64,175,0.14),transparent_60%),linear-gradient(180deg,#0b1220_0%,#090d17_60%,#080b12_100%)]',
          } as Record<string, string>)[activeTab] ||
          'bg-[linear-gradient(180deg,#0c1220_0%,#080b12_100%)]'
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab + (impressionSubTab || '') + (aboutSubTab || '')}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
        {/* 1. STARTSEITE */}
        {activeTab === 'startseite' && (
          <>
          <div className="relative min-h-[90vh] flex items-center justify-center py-20 px-4 sm:px-6 lg:px-8 overflow-hidden animate-fadeIn">
            <div className="absolute inset-0 z-0">
              <img
                src={customMenuImages.startseite || '/assets/aistudio/Bild_02.12.26_um_16.27_3f5d4d8b.jpeg'}
                alt="FabsMagic – Zauberkünstler Fabian Stucky live auf der Bühne in Deutschland"
                className="w-full h-full object-cover object-center filter brightness-85 contrast-115 saturate-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f17] via-[#0b0f17]/30 to-black/25 backdrop-blur-[0.5px]" />
            </div>

            <div className="max-w-5xl mx-auto text-center relative z-10">
              <motion.div
                ref={quoteRef}
                onPointerEnter={(e) => {
                  updateQuotePointer(e.clientX, e.clientY);
                  setQuoteHovered(true);
                }}
                onPointerMove={(e) => {
                  updateQuotePointer(e.clientX, e.clientY);
                  if (!quoteHovered) setQuoteHovered(true);
                }}
                onPointerLeave={() => setQuoteHovered(false)}
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  if (t) updateQuotePointer(t.clientX, t.clientY);
                  setQuoteHovered(true);
                }}
                onTouchMove={(e) => {
                  const t = e.touches[0];
                  if (t) updateQuotePointer(t.clientX, t.clientY);
                }}
                onTouchEnd={() => setTimeout(() => setQuoteHovered(false), 900)}
                className="relative mb-12 max-w-4xl mx-auto px-6 sm:px-10 py-8 rounded-3xl overflow-hidden cursor-default select-none transition-colors duration-500"
              >
                {/* Interactive cursor-following magic spotlight */}
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-3xl transition-opacity duration-500"
                  style={{
                    background: quoteSpotlight,
                    opacity: quoteHovered ? 1 : 0,
                  }}
                />

                {/* Soft luminous border glow on hover/wipe */}
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-3xl border border-blue-400/30"
                  animate={{ opacity: quoteHovered ? 1 : 0 }}
                  transition={{ duration: 0.4 }}
                />

                {/* Sweeping light shimmer across the quote */}
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-blue-200/15 to-transparent skew-x-[-20deg]"
                  initial={{ x: '-120%', opacity: 0 }}
                  animate={quoteHovered ? { x: '460%', opacity: [0, 1, 0] } : { x: '-120%', opacity: 0 }}
                  transition={{ duration: 1.05, ease: 'easeInOut' }}
                />

                {/* Floating stardust sparkles while hovering/wiping */}
                <AnimatePresence>
                  {quoteHovered && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                      {[
                        { left: '14%', top: '26%', delay: 0, size: 'w-1.5 h-1.5' },
                        { left: '28%', top: '72%', delay: 0.12, size: 'w-1 h-1' },
                        { left: '52%', top: '18%', delay: 0.06, size: 'w-1.5 h-1.5' },
                        { left: '74%', top: '68%', delay: 0.18, size: 'w-1 h-1' },
                        { left: '86%', top: '30%', delay: 0.09, size: 'w-1.5 h-1.5' },
                      ].map((sp, idx) => (
                        <motion.span
                          key={idx}
                          initial={{ opacity: 0, y: 8, scale: 0.4 }}
                          animate={{
                            opacity: [0, 0.9, 0.35, 0.85, 0],
                            y: [-2, -16],
                            scale: [0.6, 1.2, 0.8],
                          }}
                          exit={{ opacity: 0, scale: 0 }}
                          transition={{
                            duration: 1.8,
                            delay: sp.delay,
                            repeat: Infinity,
                            ease: 'easeOut',
                          }}
                          style={{ left: sp.left, top: sp.top }}
                          className={`absolute rounded-full bg-blue-200 shadow-[0_0_10px_rgba(251,191,36,0.9)] ${sp.size}`}
                        />
                      ))}
                    </div>
                  )}
                </AnimatePresence>

                <div className="relative z-10">
                  <h1 className="sr-only">FabsMagic – Fabian Stucky, Zauberkünstler &amp; Illusionist in Deutschland</h1>
                  <div className="flex items-center justify-center gap-3.5 mb-6">
                    <motion.span
                      animate={{ 
                        scaleX: quoteHovered ? 1.35 : 1, 
                        opacity: quoteHovered ? 1 : 0.9,
                        backgroundImage: quoteHovered ? 'linear-gradient(to right, transparent, #fde68a, #fde68a)' : undefined 
                      }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="w-20 sm:w-28 h-[2px] rounded-full bg-gradient-to-r from-transparent via-blue-400/90 to-blue-300 shadow-[0_0_8px_rgba(96,165,250,0.45)] origin-right"
                    />
                    <motion.span
                      animate={{
                        rotate: quoteHovered ? 225 : 45,
                        scale: quoteHovered ? 1.35 : 1,
                        backgroundColor: quoteHovered ? '#fde68a' : '#93c5fd',
                        boxShadow: quoteHovered
                          ? '0 0 16px rgba(253, 230, 138, 0.95)'
                          : '0 0 6px rgba(147, 197, 253, 0.5)',
                      }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                      className="w-2 h-2"
                    />
                    <motion.span
                      animate={{ 
                        scaleX: quoteHovered ? 1.35 : 1, 
                        opacity: quoteHovered ? 1 : 0.9,
                        backgroundImage: quoteHovered ? 'linear-gradient(to right, transparent, #fde68a, #fde68a)' : undefined 
                      }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="w-20 sm:w-28 h-[2px] rounded-full bg-gradient-to-r from-transparent via-blue-400/90 to-blue-300 shadow-[0_0_8px_rgba(96,165,250,0.45)] origin-left"
                    />
                  </div>

                  <motion.blockquote
                    animate={{
                      y: quoteHovered ? -2 : 0,
                      textShadow: quoteHovered
                        ? '0 0 28px rgba(147, 197, 253, 0.45), 0 4px 16px rgba(0, 0, 0, 0.6)'
                        : '0 4px 12px rgba(0, 0, 0, 0.5)',
                    }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    className="font-elegant text-4xl sm:text-5xl md:text-6xl font-medium tracking-wide leading-tight text-slate-100"
                  >
                    {customTexts.startseite?.title || '„The noblest art is that of making others happy“'}
                  </motion.blockquote>

                  <motion.p
                    animate={{
                      opacity: quoteHovered ? 1 : 0.9,
                      y: quoteHovered ? -1 : 0,
                    }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    className="font-elegant mt-4 text-xl sm:text-2xl md:text-3xl text-slate-200 italic font-normal leading-relaxed drop-shadow-md"
                  >
                    {customTexts.startseite?.desc || '„Die höchste Form der Kunst ist die, andere glücklich zu machen“'}
                  </motion.p>

                  <div className="mt-6 flex items-center justify-center gap-3.5">
                    <motion.span
                      animate={{ 
                        scaleX: quoteHovered ? 1.35 : 1, 
                        opacity: quoteHovered ? 1 : 0.9,
                        backgroundImage: quoteHovered ? 'linear-gradient(to right, transparent, #fde68a, #fde68a)' : undefined 
                      }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="w-16 sm:w-24 h-[2px] rounded-full bg-gradient-to-r from-transparent via-blue-400/90 to-blue-300 shadow-[0_0_8px_rgba(96,165,250,0.45)] origin-right"
                    />
                    <motion.cite
                      animate={{
                        letterSpacing: quoteHovered ? '0.34em' : '0.28em',
                        color: quoteHovered ? '#fde68a' : '#93c5fd',
                      }}
                      transition={{ duration: 0.4, ease: 'easeOut' }}
                      className="not-italic font-cinzel text-xs sm:text-sm uppercase font-semibold drop-shadow"
                    >
                      P.T. Barnum
                    </motion.cite>
                    <motion.span
                      animate={{ 
                        scaleX: quoteHovered ? 1.35 : 1, 
                        opacity: quoteHovered ? 1 : 0.9,
                        backgroundImage: quoteHovered ? 'linear-gradient(to right, transparent, #fde68a, #fde68a)' : undefined 
                      }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="w-16 sm:w-24 h-[2px] rounded-full bg-gradient-to-l from-transparent via-blue-400/90 to-blue-300 shadow-[0_0_8px_rgba(96,165,250,0.45)] origin-left"
                    />
                  </div>
                </div>
              </motion.div>

              {/* Awards & Badges - Large & Clear */}
              <div className="grid md:grid-cols-2 gap-6 sm:gap-8 max-w-4xl mx-auto mb-10">
                <div 
                  onClick={() => { setActiveTab('ueber-mich'); setAboutSubTab('jugendmeisterschaft'); }}
                  className="luxury-card group p-7 sm:p-8 rounded-3xl bg-slate-950/50 border border-blue-400/35 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left backdrop-blur-md cursor-pointer hover:border-blue-300/70"
                >
                  <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl bg-black/35 p-3 flex items-center justify-center shrink-0 border border-white/10 group-hover:border-blue-400/45 shadow-inner transition-colors duration-300">
                    <img 
                      src="/assets/aistudio/2_Platz_schwarz-removebg-preview_1__049c0769.png" 
                      alt="2. Platz Deutsche Jugendmeisterschaft" 
                      className="w-full h-full object-contain filter drop-shadow-xl transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div>
                    <h3 className="font-cinzel font-semibold text-slate-100 group-hover:text-blue-200 transition-colors duration-300 text-base sm:text-lg leading-snug">Preisträger der Deutschen Jugendmeisterschaft</h3>
                    <p className="text-xs sm:text-sm text-slate-300 group-hover:text-slate-200 transition-colors duration-300 mt-1">2. Platz 2023</p>
                  </div>
                </div>

                <div 
                  onClick={() => { setActiveTab('ueber-mich'); setAboutSubTab('mzvd'); }}
                  className="luxury-card group p-7 sm:p-8 rounded-3xl bg-slate-950/50 border border-blue-400/35 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left backdrop-blur-md cursor-pointer hover:border-blue-300/70"
                >
                  <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl bg-black/35 p-3 flex items-center justify-center shrink-0 border border-white/10 group-hover:border-blue-400/45 shadow-inner transition-colors duration-300">
                    <img 
                      src="/assets/aistudio/images-removebg-preview_aae4733d.png" 
                      alt="Magischer Zirkel Deutschland" 
                      className="w-full h-full object-contain filter drop-shadow-xl transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div>
                    <h3 className="font-cinzel font-semibold text-slate-100 group-hover:text-blue-200 transition-colors duration-300 text-base sm:text-lg leading-snug">Mitglied im MZvD</h3>
                    <p className="text-xs sm:text-sm text-slate-300 group-hover:text-slate-200 transition-colors duration-300 mt-1">Internationale Zauberervereinigung</p>
                  </div>
                </div>
              </div>

              {/* Clickable Kundenbewertungen Field */}
              <div
                onClick={() => document.getElementById('kundenbewertungen')?.scrollIntoView({ behavior: 'smooth' })}
                className="luxury-card group max-w-md mx-auto mb-12 px-8 py-5 rounded-3xl bg-slate-950/50 border border-blue-400/35 flex flex-col items-center justify-center gap-2 backdrop-blur-md cursor-pointer hover:border-blue-300/70"
              >
                <div className="flex items-center gap-1.5 text-blue-400 transition-transform duration-300 group-hover:scale-105">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-5 h-5 fill-amber-300 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]" />
                  ))}
                </div>
                <div className="text-sm font-semibold text-white tabular-nums">
                  {(reviewsList.length > 0 ? (reviewsList.reduce((acc, r) => acc + r.rating, 0) / reviewsList.length).toFixed(1).replace('.', ',') : '5,0')} von 5,0
                </div>
                <div className="font-cinzel font-semibold text-blue-400 group-hover:text-blue-200 transition-colors text-base flex items-center gap-1.5">
                  <span>Kundenbewertungen</span>
                  <ChevronDown className="w-4 h-4 transition-transform duration-300 group-hover:translate-y-0.5" />
                </div>
              </div>

              {/* Official Trailer Section on Startseite (2-Klick YouTube Datenschutz) */}
              <div className="max-w-4xl mx-auto p-4 sm:p-6 rounded-3xl bg-slate-950/55 border border-blue-400/30 hover:border-blue-300/55 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_32px_-10px_rgba(59,130,246,0.2)] transition-all duration-500 backdrop-blur-md">
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-slate-800 shadow-2xl relative">
                  {(cookieConsent === 'all' || youtubeUnblocked['trailer']) ? (
                    <iframe
                      src="https://www.youtube.com/embed/UqPFrq-hhvo"
                      title="FabsMagic Moderne Zauberei - Trailer"
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 sm:p-10 text-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950/30 space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center">
                        <Play className="w-7 h-7" />
                      </div>
                      <div className="space-y-2 max-w-lg">
                        <h4 className="font-cinzel text-lg sm:text-xl font-bold text-white">FabsMagic Moderne Zauberei – Trailer</h4>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                          Aus Datenschutzgründen wird dieses YouTube-Video erst nach Ihrer Zustimmung geladen. Beim Laden werden Daten (z. B. Ihre IP-Adresse) an Google/YouTube übertragen.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                          onClick={() => setYoutubeUnblocked({ ...youtubeUnblocked, trailer: true })}
                          className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-black font-bold text-xs shadow-lg transition cursor-pointer"
                        >
                          Video jetzt laden
                        </button>
                        <button
                          onClick={() => handleSaveCookieConsent('all')}
                          className="px-5 py-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition cursor-pointer"
                        >
                          Alle YouTube-Videos dauerhaft erlauben
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Kundenbewertungen Section (Punkt 7) */}
          <div id="kundenbewertungen" className="pt-20 pb-24 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto scroll-mt-24">
            <div className="text-center max-w-2xl mx-auto mb-12">
                  <span className="text-blue-400 text-xs font-semibold tracking-[0.22em] uppercase mb-2 block">Stimmen &amp; Erfahrungen</span>
                  <h2 className="font-cinzel text-3xl sm:text-4xl font-semibold text-slate-50 tracking-wide mb-3">Kundenbewertungen</h2>
                  <div className="flex items-center justify-center gap-3 mb-4">
                    <span className="w-12 h-px bg-gradient-to-r from-transparent to-blue-400/75" />
                    <span className="w-1.5 h-1.5 rotate-45 bg-blue-300/85" />
                    <span className="w-12 h-px bg-gradient-to-l from-transparent to-blue-400/75" />
                  </div>
                  {reviewsList.length > 0 && (
                    <div className="inline-flex items-center gap-2.5 text-sm text-slate-300">
                      <div className="flex items-center gap-1 text-blue-400">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-amber-300 text-amber-300" />
                        ))}
                      </div>
                      <span className="font-semibold text-white tabular-nums">
                        {(reviewsList.reduce((acc, r) => acc + r.rating, 0) / reviewsList.length).toFixed(1).replace('.', ',')} von 5,0
                      </span>
                    </div>
                  )}
                </div>

                {reviewsList.length > 0 ? (
                  <div className="grid md:grid-cols-2 gap-6 text-left">
                    {reviewsList.map((rev, idx) => (
                      <motion.div
                        key={rev.id}
                        initial={{ opacity: 0, y: 18, scale: 0.982 }}
                        whileInView={{ opacity: 1, y: 0, scale: 1 }}
                        viewport={{ once: true, amount: 0.12 }}
                        transition={{ duration: 0.5, delay: Math.min(idx * 0.06, 0.24), ease: [0.16, 1, 0.3, 1] }}
                        className="luxury-card group p-7 sm:p-8 rounded-3xl bg-[#0f1522]/85 border border-amber-400/40 hover:border-amber-300/70 backdrop-blur-md flex flex-col justify-between space-y-5"
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 text-amber-400 transition-transform duration-300 group-hover:scale-105 origin-left">
                              {Array.from({ length: 5 }).map((_, idx) => (
                                <Star
                                  key={idx}
                                  className={`w-4 h-4 ${idx < rev.rating ? 'fill-amber-300 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.3)]' : 'text-slate-700'}`}
                                />
                              ))}
                            </div>
                            {rev.date && <span className="text-xs text-slate-400">{rev.date}</span>}
                          </div>
                          <p className="font-elegant text-slate-200 text-lg sm:text-xl leading-relaxed italic group-hover:text-white transition-colors duration-300">
                            „{rev.text}“
                          </p>
                        </div>
                        <div className="pt-4 border-t border-white/[0.07] flex items-center justify-between text-xs">
                          <span className="font-semibold text-white">{rev.author}</span>
                          <span className="text-blue-400/90 font-medium">{rev.occasion}</span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 sm:p-10 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] shadow-xl backdrop-blur-md text-center space-y-4 max-w-3xl mx-auto">
                    <div className="flex items-center justify-center gap-1 text-blue-400">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star key={idx} className="w-5 h-5 fill-amber-300 text-amber-300" />
                      ))}
                    </div>
                    <h3 className="font-cinzel text-lg sm:text-xl font-bold text-white">Verifizierte Kundenstimmen folgen in Kürze</h3>
                    <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-xl mx-auto">
                      Hier erscheinen in Kürze echte Rezensionen von Veranstaltern, Hochzeitsgesellschaften und Firmenkunden über die Shows von FabsMagic.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                      <button
                        onClick={() => setActiveTab('kontakt')}
                        className="px-6 py-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition cursor-pointer"
                      >
                        Feedback zu einer Show senden
                      </button>
                      {isAdminLoggedIn && (
                        <button
                          onClick={() => {
                            setAdminTab('bewertungenTab');
                            setAdminDashboardOpen(true);
                          }}
                          className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-black font-bold text-xs transition cursor-pointer"
                        >
                          Bewertungen verwalten
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
          </>
        )}

        {/* 2. ANLÄSSE */}
        {activeTab === 'anaesse' && (
          <div className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto animate-fadeIn">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <span className="text-blue-400 text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase mb-3 block">Anlässe</span>
              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-wide text-slate-50 leading-tight mb-5">{customTexts.anaesse?.title || 'Für jeden Moment das passende Highlight'}</h1>
              <div className="flex items-center justify-center gap-3 mb-8">
                <span className="w-14 h-px bg-gradient-to-r from-transparent to-blue-400/80" />
                <span className="w-1.5 h-1.5 rotate-45 bg-blue-300/90" />
                <span className="w-14 h-px bg-gradient-to-l from-transparent to-blue-400/80" />
              </div>
              <div className="p-7 sm:p-8 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] text-slate-300 text-base leading-relaxed shadow-xl backdrop-blur-md">
                <p className="mb-4">
                  {customTexts.anaesse?.desc || 'Jede Show von FabsMagic ist einzigartig und perfekt auf den jeweiligen Anlass abgestimmt. Es gibt nichts Schöneres, als Menschen durch Zauberei zum Staunen und Lachen zu bringen und in verblüffte Augen zu sehen.'}
                </p>
                <p className="font-elegant text-blue-400 italic text-xl sm:text-2xl">
                  „Lassen Sie sich ein in eine Welt voller Magie &amp; Zauberei.“
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                { 
                  title: 'Hochzeiten und Geburtstage', 
                  img: '/assets/aistudio/Hochzeiten_und_Geburtstage_b0b71801.jpg', 
                  desc: 'Emotionale und magische Momente für unvergessliche private Feiern.' 
                },
                { 
                  title: 'Moderation und Galashows', 
                  img: '/assets/aistudio/Moderation___Galashows_b2108449.jpg', 
                  desc: 'Charmante Moderation gepaart mit erstklassigen magischen Einlagen.' 
                },
                { 
                  title: 'Firmenfeiern', 
                  img: '/assets/aistudio/Firmenfeiern_790aa519.jpg', 
                  desc: 'Niveauvolle Unterhaltung, die Mitarbeiter und Geschäftspartner begeistert.' 
                },
                { 
                  title: 'Öffentliche Veranstaltungen', 
                  img: '/assets/aistudio/_ffentliche_Veranstaltungen_e76c2e23.jpg', 
                  desc: 'Große Bühnenmomente und Publikumsmagneten für Stadtfeste und Events.' 
                },
                { 
                  title: 'Kindershows', 
                  img: '/assets/aistudio/Kindershows_4922fe54.jpg', 
                  desc: 'Mitreißende Zaubershows speziell für junge Zuschauer konzipiert.' 
                },
                { 
                  title: 'Kindergeburtstage', 
                  img: '/assets/aistudio/IMG_8964_cd64bef2.jpeg', 
                  desc: 'Interaktiver Zauberspaß direkt vor Ort mit unvergesslichen Highlights.' 
                },
              ].map((item, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 20, scale: 0.982 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.5, delay: Math.min((idx % 3) * 0.06, 0.18), ease: [0.16, 1, 0.3, 1] }}
                  className="luxury-card rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] hover:border-blue-400/45 overflow-hidden flex flex-col justify-between group"
                >
                  <div className="luxury-img-frame relative aspect-[16/10] bg-black cursor-pointer" onClick={() => setSelectedImage(item.img)}>
                    <img 
                      src={item.img} 
                      alt={item.title} 
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f1522] via-transparent to-transparent opacity-80" />
                  </div>
                  <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-cinzel text-xl font-semibold mb-3 text-slate-100 group-hover:text-blue-200 transition-colors duration-300">{item.title}</h3>
                      <p className="text-slate-400 text-sm leading-relaxed mb-6">{item.desc}</p>
                    </div>
                    <button 
                      onClick={() => setActiveTab('kontakt')}
                      className="inline-flex items-center gap-2 text-xs font-semibold text-blue-400 hover:text-white transition cursor-pointer w-fit whitespace-nowrap"
                    >
                      <span>Anfrage senden</span>
                      <ChevronRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* 3. PROGRAMME */}
        {activeTab === 'programme' && (
          <div className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto animate-fadeIn">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <span className="text-blue-400 text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase mb-3 block">Repertoire</span>
              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-wide text-slate-50 leading-tight mb-4">{customTexts.programme?.title || 'Die Show-Programme'}</h1>
              <div className="flex items-center justify-center gap-3 mb-5">
                <span className="w-14 h-px bg-gradient-to-r from-transparent to-blue-400/80" />
                <span className="w-1.5 h-1.5 rotate-45 bg-blue-300/90" />
                <span className="w-14 h-px bg-gradient-to-l from-transparent to-blue-400/80" />
              </div>
              <p className="text-slate-400 mb-8">{customTexts.programme?.desc || 'Entdecken Sie maßgeschneiderte Darbietungen für jedes Publikum und jede Altersgruppe.'}</p>

              {/* Audience Group Filter */}
              <div className="flex flex-col items-center gap-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-400/80">
                  Publikumsgruppe wählen
                </span>
                <div
                  role="tablist"
                  aria-label="Programme nach Publikumsgruppe filtern"
                  className="inline-flex flex-wrap justify-center gap-1.5 p-1.5 rounded-2xl bg-[#0f1522]/90 border border-blue-400/25 shadow-xl"
                >
                  {[
                    { id: 'alle' as const, label: 'Alle Programme' },
                    { id: 'kinder' as const, label: 'Kinder' },
                    { id: 'familien' as const, label: 'Familien' },
                    { id: 'erwachsene' as const, label: 'Erwachsene' },
                    { id: 'galashows' as const, label: 'Eventpublikum' },
                  ].map((filterTab) => {
                    const isActive = programFilter === filterTab.id;
                    return (
                      <button
                        key={filterTab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setProgramFilter(filterTab.id)}
                        className={`px-4 sm:px-5 py-2 rounded-xl text-xs font-semibold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-blue-500 text-black shadow-[0_0_20px_rgba(59,130,246,0.35)]'
                            : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                        }`}
                      >
                        {filterTab.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-10">
              {(programFilter === 'alle'
                ? programsList
                : programsList.filter((prog) => prog.audienceGroups.includes(programFilter))
              ).map((prog, idx) => (
                <motion.div
                  key={`${programFilter}-${prog.id}`}
                  initial={{ opacity: 0, y: 20, scale: 0.982 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.5, delay: idx === 0 ? 0 : 0.04, ease: [0.16, 1, 0.3, 1] }}
                  className={`luxury-card group p-7 sm:p-10 rounded-3xl bg-[#0f1522]/85 border flex flex-col md:flex-row gap-8 items-center transition-all duration-700 ${
                    activeWandId === prog.id
                      ? 'border-blue-300/60 shadow-[0_0_40px_rgba(96,165,250,0.22)]'
                      : 'border-white/[0.08] hover:border-blue-400/45'
                  }`}
                >
                  <div className="luxury-img-frame w-full md:w-80 aspect-[16/10] rounded-2xl bg-black shrink-0 border border-white/10 group-hover:border-blue-400/40 shadow-lg cursor-pointer transition-colors" onClick={() => setSelectedImage(prog.img)}>
                    <img src={prog.img} alt={prog.title} className={`w-full h-full object-cover ${prog.id === '1' || prog.id === '2' || prog.id === '7' ? 'object-[center_20%]' : prog.id === '8' ? 'object-[center_45%]' : prog.id === '4' ? 'object-[center_42%]' : ''} group-hover:scale-[1.03] transition duration-700`} />
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-3 mb-2.5">
                          <motion.button
                            type="button"
                            onClick={(e) => triggerWandEasterEgg(e, prog.id)}
                            aria-label={`Magischen Lichtakzent für ${prog.title} auslösen`}
                            whileHover={{ scale: 1.08, rotate: -6 }}
                            whileTap={{ scale: 0.94, rotate: 8 }}
                            animate={
                              activeWandId === prog.id
                                ? { rotate: [0, -14, 6, 0], scale: [1, 1.12, 1] }
                                : {}
                            }
                            transition={{ duration: 0.6, ease: 'easeOut' }}
                            className={`relative p-2 rounded-xl border transition-all duration-500 cursor-pointer focus:outline-none ${
                              activeWandId === prog.id
                                ? 'bg-blue-400/15 border-blue-300/60 text-blue-200 shadow-[0_0_20px_rgba(147,197,253,0.4)]'
                                : 'bg-blue-500/10 border-blue-500/20 group-hover:bg-blue-500/20 group-hover:border-blue-400/50 text-blue-400'
                            }`}
                          >
                            <Wand2 className="w-5 h-5 text-current" />
                          </motion.button>
                          <span className="text-xs font-semibold text-blue-400 uppercase tracking-widest">{prog.category}</span>
                        </div>
                        {prog.duration && (
                          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/75 border border-blue-400/25 text-xs mb-3">
                            <Clock className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span className="text-slate-400 font-medium">Dauer:</span>
                            <span className="text-blue-200 font-semibold">{prog.duration}</span>
                          </div>
                        )}
                        <h3 className="font-cinzel text-2xl font-semibold text-slate-100 group-hover:text-blue-200 transition-colors duration-300">{prog.title}</h3>
                      </div>

                      {prog.championshipLogo && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('ueber-mich');
                            setAboutSubTab('jugendmeisterschaft');
                          }}
                          title="Ausgezeichnet bei der Deutschen Jugendmeisterschaft – Mehr erfahren"
                          className="group/crest self-start shrink-0 flex flex-col items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-950/55 border border-blue-400/20 hover:border-blue-300/45 transition-all duration-300 cursor-pointer"
                        >
                          <img
                            src={prog.championshipLogo}
                            alt="Logo Deutsche Jugendmeisterschaft Allgemeine Magie 2023"
                            className="w-28 sm:w-32 h-16 sm:h-20 object-contain opacity-90 group-hover/crest:opacity-100 transition-opacity duration-300"
                          />
                          <div className="flex flex-col items-center leading-tight text-center">
                            <span className="text-[8.5px] uppercase tracking-[0.18em] text-slate-400 font-medium">
                              Preisgekrönte
                            </span>
                            <span className="text-[10.5px] uppercase tracking-wider text-blue-400/90 font-semibold">
                              Meisterschaftsnummer
                            </span>
                          </div>
                        </button>
                      )}
                    </div>
                    <p className="text-slate-300 text-base leading-relaxed mb-6">{prog.text}</p>
                    <div className="flex flex-col items-start gap-2.5">
                      <button
                        onClick={() => setActiveTab('kontakt')}
                        className="luxury-btn px-6 py-2.5 rounded-full bg-slate-800/90 hover:bg-blue-500 hover:text-black font-semibold text-xs border border-slate-700 hover:border-blue-400 cursor-pointer whitespace-nowrap"
                      >
                        Dieses Programm anfragen
                      </button>
                      {prog.detailsTab && (
                        <button
                          type="button"
                          onClick={() => setActiveTab(prog.detailsTab!)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-200 transition-colors cursor-pointer group/link"
                        >
                          <span>{prog.detailsLabel || 'Mehr erfahren'}</span>
                          <ChevronRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover/link:translate-x-1" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* 4. GROSSILLUSIONSSHOW — Signature Flagship Stage Production */}
        {activeTab === 'grossillusionsshow' && (
          <div className="animate-fadeIn">
            {/* Theatrical Full-Bleed Stage Hero Banner */}
            <section
              onPointerEnter={() => setIllusionSweepKey((k) => k + 1)}
              onTouchStart={() => setIllusionSweepKey((k) => k + 1)}
              className="relative overflow-hidden border-b border-amber-300/15 py-20 sm:py-28 px-4 sm:px-6 lg:px-8"
            >
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                <img
                  src="/assets/aistudio/IMG_7896_9a41dab5.jpeg"
                  alt=""
                  className="w-full h-full object-cover object-[center_32%] opacity-25 filter contrast-125"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse 70% 60% at 50% 25%, rgba(253, 230, 138, 0.14), rgba(11, 15, 23, 0.82) 60%, #07090e 100%)',
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#07090e]/70 via-transparent to-[#07090e]" />

                {/* Feiner Licht-Schweif beim Überfahren / Wischen */}
                {illusionSweepKey > 0 && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 overflow-hidden"
                    style={{
                      maskImage:
                        'linear-gradient(to bottom, transparent 0%, black 20%, black 80%, transparent 100%)',
                      WebkitMaskImage:
                        'linear-gradient(to bottom, transparent 0%, black 20%, black 80%, transparent 100%)',
                    }}
                  >
                    <motion.div
                      key={illusionSweepKey}
                      initial={{ x: '-80%', opacity: 0 }}
                      animate={{ x: '220%', opacity: [0, 1, 0.9, 0] }}
                      transition={{ duration: 1.55, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-y-0 left-0 w-[48%] skew-x-[-22deg]"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, rgba(253, 230, 138, 0.04) 24%, rgba(254, 243, 199, 0.14) 68%, rgba(255, 255, 255, 0.2) 82%, transparent 100%)',
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
                <div className="flex items-center justify-center text-xs sm:text-sm font-semibold tracking-[0.26em] uppercase text-amber-200/90">
                  <span>Original Illusionen aus Las Vegas</span>
                </div>

                <h1 className="font-cinzel text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-wide leading-tight bg-gradient-to-b from-amber-100 via-amber-200 to-amber-400 bg-clip-text text-transparent drop-shadow-[0_6px_28px_rgba(0,0,0,0.75)]">
                  {customTexts.grossillusionsshow?.title || 'Großillusionsshow'}
                </h1>

                <div className="flex items-center justify-center gap-3.5">
                  <span className="w-16 sm:w-24 h-px bg-gradient-to-r from-transparent to-amber-300/80" />
                  <span className="w-2 h-2 rotate-45 bg-amber-200 shadow-[0_0_12px_rgba(253,230,138,0.85)]" />
                  <span className="w-16 sm:w-24 h-px bg-gradient-to-l from-transparent to-amber-300/80" />
                </div>

                <p className="font-elegant italic text-xl sm:text-2xl lg:text-3xl text-slate-200/95 max-w-2xl mx-auto leading-relaxed">
                  The Art of Spectacular Entertainment
                </p>
              </div>
            </section>

            <div className="py-14 sm:py-18 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-12 sm:space-y-14">
              {/* Clear Overview Strip: Exklusive Show von FabsMagic */}
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.982 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="luxury-card p-7 sm:p-9 rounded-3xl bg-gradient-to-br from-[#12100c] via-[#0d1018] to-[#080a0f] border border-amber-400/50 shadow-[0_0_30px_rgba(253,230,138,0.2)] grid lg:grid-cols-12 gap-6 lg:gap-8 items-center"
              >
                <div className="lg:col-span-6 space-y-2.5">
                  <span className="text-[11px] uppercase tracking-[0.22em] text-amber-200/90 font-semibold block">
                    Exklusive Show von FabsMagic
                  </span>
                  <h2 className="font-cinzel text-xl sm:text-2xl font-semibold text-amber-50">
                    Bühnenmagie im Las-Vegas-Format
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Eindrucksvolle Großbühnen-Magie mit choreografierter Licht- und Musikdramaturgie für Galas und Großveranstaltungen.
                  </p>
                </div>

                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {[
                    { label: 'Inszenierung', value: 'Musik, Licht & Effekte' },
                    { label: 'Spielzeit', value: '8–10 Minuten' },
                    { label: 'Ideal für', value: 'Galas & Firmenfeiern' },
                  ].map((fact) => (
                    <div
                      key={fact.label}
                      className="p-4 rounded-2xl bg-slate-950/65 border border-amber-300/15 space-y-1"
                    >
                      <span className="text-[10px] uppercase tracking-[0.18em] text-amber-200/75 font-semibold block">
                        {fact.label}
                      </span>
                      <span className="text-sm font-semibold text-slate-100 block">
                        {fact.value}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Balanced Two-Column Main Photo Showcase */}
              <div className="grid md:grid-cols-2 gap-6">
                {[
                  {
                    src: customMenuImages.grossillusionsshow || '/assets/aistudio/Gro_illusionsshow_1_24904569.jpg',
                    alt: 'Großillusionsshow Hauptbühne',
                  },
                  {
                    src: '/assets/aistudio/Gro_illusionsshow_2_46f9b26c.jpg',
                    alt: 'Großillusionsshow Inszenierung',
                  },
                ].map((photo, idx) => (
                  <motion.div
                    key={photo.alt}
                    initial={{ opacity: 0, y: 18, scale: 0.982 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.5, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => setSelectedImage(photo.src)}
                    className="luxury-card luxury-img-frame group relative rounded-3xl border border-amber-400/50 shadow-[0_0_30px_rgba(253,230,138,0.2)] hover:border-amber-200/60 bg-black cursor-pointer aspect-[16/10]"
                  >
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700"
                    />
                  </motion.div>
                ))}
              </div>

              {/* Editorial Repertoire Card */}
              <div id="grossillusion-details" className="luxury-card p-8 sm:p-11 rounded-3xl bg-gradient-to-b from-[#0e111a] to-[#090b10] border border-amber-400/50 shadow-[0_0_30px_rgba(253,230,138,0.18)] space-y-8">
                <div className="max-w-4xl space-y-3">
                  <span className="text-xs uppercase tracking-[0.22em] text-amber-200/85 font-semibold block">Die Inszenierung</span>
                  <p className="font-elegant text-2xl sm:text-3xl text-amber-50/95 leading-relaxed">
                    {grossIllusionContent.para1}
                  </p>
                </div>

                <div className="border-t border-b border-amber-300/15 py-7 space-y-5">
                  <h3 className="font-cinzel text-lg sm:text-xl font-semibold text-amber-200">
                    {grossIllusionContent.bulletTitle}
                  </h3>
                  <div className="grid md:grid-cols-3 gap-5">
                    {[
                      grossIllusionContent.bullet1,
                      grossIllusionContent.bullet2,
                      grossIllusionContent.bullet3,
                    ].map((point, idx) => (
                      <div
                        key={idx}
                        className="p-6 rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-amber-400/50 shadow-[0_0_30px_rgba(253,230,138,0.18)] hover:border-amber-200/45 transition-colors flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-cinzel font-semibold tracking-widest text-amber-200/80">
                            0{idx + 1}
                          </span>
                          <span className="flex-1 h-px bg-gradient-to-r from-amber-300/50 to-transparent" />
                        </div>
                        <p className="text-slate-100 text-base leading-relaxed font-medium">
                          {point}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-4xl">
                  {grossIllusionContent.para2}
                </p>
              </div>

              {/* Dramatic Black & White Stage Monograph */}
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300/15 pb-3">
                  <h3 className="font-cinzel text-xl sm:text-2xl font-semibold text-amber-100">Impressionen aus der Produktion</h3>
                  <span className="text-xs text-amber-200/75 tracking-wide">Bühne · Licht · Illusion</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-6">
                  {[
                    '/assets/aistudio/Gro_illusionsshow_3_f31cea39.jpg',
                    '/assets/aistudio/Gro_illusionsshow_4_62a12e73.jpg',
                  ].map((src, i) => (
                    <div
                      key={i}
                      onClick={() => setSelectedImage(src)}
                      className="luxury-card luxury-img-frame rounded-3xl border border-amber-400/50 shadow-[0_0_30px_rgba(253,230,138,0.18)] hover:border-amber-200/55 bg-black group cursor-pointer aspect-[16/10] relative"
                    >
                      <img src={src} alt="Großillusionsshow Bühnenmoment" className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700 filter grayscale contrast-125" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Prestige Event CTA */}
              <div className="luxury-card relative overflow-hidden p-8 sm:p-11 rounded-3xl bg-gradient-to-br from-[#14110c] via-[#0d1018] to-[#080a0f] border border-amber-400/60 shadow-[0_0_35px_rgba(253,230,138,0.22)]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 right-0 w-96 h-96 rounded-full opacity-20 blur-3xl"
                  style={{ background: 'radial-gradient(circle, rgba(253,230,138,0.45), transparent 70%)' }}
                />

                <div className="relative z-10 space-y-7">
                  <div className="max-w-3xl space-y-3">
                    <span className="text-xs uppercase tracking-[0.22em] text-amber-200/85 font-semibold block">Buchung &amp; Integration</span>
                    <h3 className="font-cinzel text-2xl sm:text-3xl font-semibold text-amber-50">
                      Perfekt für Veranstaltungen, die Eindruck hinterlassen sollen
                    </h3>
                    <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                      Dieser Showact lässt sich flexibel in ein bestehendes Galaprogramm integrieren oder als eigenständiges Haupt-Highlight präsentieren.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                    {[
                      'Firmenevents',
                      'Galashows',
                      'Varietés',
                      'Öffentliche Veranstaltungen',
                    ].map((occasion) => (
                      <div key={occasion} className="flex items-center gap-3 py-3 border-t border-amber-400/50 shadow-[0_0_30px_rgba(253,230,138,0.18)] text-slate-200 text-sm">
                        <span className="w-1.5 h-1.5 rotate-45 bg-amber-300 shrink-0" />
                        <span>{occasion}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-amber-300/15">
                    <p className="text-sm text-slate-200 max-w-xl pt-3 sm:pt-0">
                      Jetzt anfragen und gemeinsam ein Bühnenerlebnis schaffen, über das Ihre Gäste noch lange sprechen werden.
                    </p>
                    <button
                      onClick={() => setActiveTab('kontakt')}
                      className="luxury-btn px-8 py-3.5 rounded-full bg-gradient-to-r from-amber-300 via-amber-200 to-yellow-300 hover:from-amber-200 hover:to-yellow-200 text-black font-bold text-xs sm:text-sm shadow-[0_8px_28px_rgba(253,230,138,0.22)] shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      Großillusionsshow anfragen
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ZAUBERWORKSHOP */}
        {activeTab === 'zauberworkshop' && (
          <div className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto animate-fadeIn">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <span className="text-blue-400 text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase mb-3 block">Interaktiver Kurs · Ab 10 Jahren</span>
              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-wide text-slate-50 leading-tight mb-5">{customTexts.zauberworkshop?.title || 'Der interaktive Zauberworkshop „Magische Momente erschaffen“'}</h1>
              <div className="flex items-center justify-center gap-3">
                <span className="w-14 h-px bg-gradient-to-r from-transparent to-blue-400/80" />
                <span className="w-1.5 h-1.5 rotate-45 bg-blue-300/90" />
                <span className="w-14 h-px bg-gradient-to-l from-transparent to-blue-400/80" />
              </div>
            </div>

            {/* Top Images (First & Third uploaded workshop images) */}
            <div className="mb-12 grid md:grid-cols-2 gap-8">
              {[
                '/assets/aistudio/IMG_7492_b8eae3a2.jpeg',
                '/assets/aistudio/IMG_8973_ab99302c.jpeg',
              ].map((src, i) => (
                <div key={i} className="luxury-card luxury-img-frame rounded-3xl border border-blue-400/35 hover:border-blue-300/70 bg-slate-900 group cursor-pointer aspect-[16/10]" onClick={() => setSelectedImage(src)}>
                  <img 
                    src={src} 
                    alt={`FabsMagic Zauberworkshop – Zaubertricks und Illusionen lernen (${i + 1})`} 
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700"
                  />
                </div>
              ))}
            </div>

            <div className="luxury-card p-8 sm:p-12 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] hover:border-blue-400/40 space-y-8 mb-12">
              <p className="text-slate-200 text-lg sm:text-xl leading-relaxed">
                Der interaktive Zauberworkshop <strong>„Magische Momente erschaffen“</strong> dauert ca. <strong>60 bis 90 Minuten</strong>.
              </p>
              
              <div className="p-6 rounded-2xl bg-slate-950/75 border border-white/[0.06]">
                <h4 className="font-semibold text-blue-400 mb-4 text-base">Kursinhalte &amp; Highlights:</h4>
                <ul className="space-y-3 text-slate-300 text-sm">
                  <li className="flex items-center gap-2.5"><CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" /> Fünf spannende Illusionen – von Kartentricks bis zur Gedankenübertragung</li>
                  <li className="flex items-center gap-2.5"><CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" /> Schritt-für-Schritt Vermittlung einfacher Grundtechniken</li>
                  <li className="flex items-center gap-2.5"><CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" /> Sofort im Handumdrehen anwendbar für die neuen Zauberlehrlinge</li>
                </ul>
              </div>
            </div>

            {/* Perfect for events */}
            <div className="luxury-card p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-[#0f172a]/90 via-[#0d1320]/95 to-[#0b0f17] border border-blue-400/20 hover:border-blue-400/45">
              <h3 className="font-cinzel text-2xl font-semibold mb-4 text-blue-200">Zielgruppe &amp; Einsatzmöglichkeiten</h3>
              <p className="text-slate-300 text-sm mb-6">Dieser Workshop ist empfohlen <strong>ab 10 Jahren</strong> und ist perfekt geeignet für:</p>
              
              <ul className="space-y-3 mb-8 text-slate-200 text-sm">
                <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rotate-45 bg-blue-400/85 shrink-0" /> Kindergeburtstage</li>
                <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rotate-45 bg-blue-400/85 shrink-0" /> Freizeiten</li>
                <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rotate-45 bg-blue-400/85 shrink-0" /> Schulklassen</li>
                <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rotate-45 bg-blue-400/85 shrink-0" /> Perfekt kombinierbar im Anschluss an eine Zaubershow</li>
              </ul>

              <div className="p-6 rounded-2xl bg-black/40 border border-blue-500/25 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-sm font-medium text-slate-200">Jetzt anfragen und den Zauberworkshop für Ihr Event buchen.</p>
                <button
                  onClick={() => setActiveTab('kontakt')}
                  className="luxury-btn px-6 py-3 rounded-full bg-gradient-to-r from-blue-600 to-blue-500 text-black font-bold text-xs shadow-lg shrink-0 cursor-pointer whitespace-nowrap"
                >
                  Jetzt anfragen
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. IMPRESSIONEN (GALERIE & VIDEOS) */}
        {activeTab === 'impressionen' && (
          <div className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto animate-fadeIn">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <span className="text-blue-400 text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase mb-3 block">Momente für die Ewigkeit</span>
              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-wide text-slate-50 leading-tight mb-5">Impressionen</h1>
              <div className="flex items-center justify-center gap-3 mb-7">
                <span className="w-14 h-px bg-gradient-to-r from-transparent to-blue-400/80" />
                <span className="w-1.5 h-1.5 rotate-45 bg-blue-300/90" />
                <span className="w-14 h-px bg-gradient-to-l from-transparent to-blue-400/80" />
              </div>
              
              {/* Sub-tabs for Galerie & Videos */}
              <div className="inline-flex p-1.5 rounded-full bg-[#0f1522] border border-blue-400/25 shadow-xl">
                <button
                  onClick={() => setImpressionSubTab('galerie')}
                  className={`px-6 py-2.5 rounded-full text-xs font-semibold transition flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                    impressionSubTab === 'galerie' ? 'bg-blue-500 text-black shadow-lg' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>Galerie</span>
                </button>
                <button
                  onClick={() => setImpressionSubTab('videos')}
                  className={`px-6 py-2.5 rounded-full text-xs font-semibold transition flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                    impressionSubTab === 'videos' ? 'bg-blue-500 text-black shadow-lg' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Video className="w-4 h-4" />
                  <span>Videos</span>
                </button>
              </div>
            </div>

            {impressionSubTab === 'galerie' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-fadeIn">
                {galleryImages.map((src, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 16, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.45, delay: Math.min((idx % 4) * 0.05, 0.15), ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => handleOpenGalleryImage(src)}
                    className="luxury-card luxury-img-frame group relative rounded-2xl aspect-[4/3] cursor-pointer border border-slate-800 hover:border-blue-400/60 bg-slate-900"
                  >
                    <img src={src} alt={`FabsMagic Zaubershow Impression ${idx + 1} – Zauberkünstler Fabian Stucky`} loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-[1.04] transition duration-700" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-end p-3">
                      <span className="p-2 rounded-full bg-slate-950/75 border border-blue-400/35 text-blue-400/90 backdrop-blur-md shadow-lg">
                        <Eye className="w-4 h-4" />
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="max-w-5xl mx-auto space-y-12 animate-fadeIn">
                <div className="text-center max-w-2xl mx-auto mb-10">
                  <h3 className="font-cinzel text-2xl font-bold mb-3 text-slate-100">Live-Videos &amp; Medienberichte</h3>
                  <p className="text-slate-300 text-sm">
                    Erleben Sie FabsMagic in Aktion – von offiziellen Trailern bis hin zu TV-Beiträgen und Radio-Interviews.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-8">
                  {videosList.map((vid, idx) => (
                    <motion.div
                      key={vid.id}
                      initial={{ opacity: 0, y: 18, scale: 0.982 }}
                      whileInView={{ opacity: 1, y: 0, scale: 1 }}
                      viewport={{ once: true, amount: 0.12 }}
                      transition={{ duration: 0.5, delay: (idx % 2) * 0.06, ease: [0.16, 1, 0.3, 1] }}
                      className="luxury-card group p-6 rounded-3xl bg-slate-900/90 border border-blue-500/30 hover:border-blue-400/60 space-y-4 flex flex-col justify-between"
                    >
                      <div className="aspect-video rounded-2xl overflow-hidden bg-black border border-slate-700/80 shadow-lg relative">
                        {(cookieConsent === 'all' || youtubeUnblocked[vid.id]) ? (
                          <iframe 
                            src={`https://www.youtube.com/embed/${vid.youtubeId}`} 
                            title={vid.title}
                            className="w-full h-full object-cover"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950/30 space-y-3">
                            <Play className="w-8 h-8 text-blue-400 transition-transform duration-300 group-hover:scale-110" />
                            <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
                              Aus Datenschutzgründen wird dieses YouTube-Video erst nach Ihrer Zustimmung geladen (Datenübertragung an Google/YouTube).
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                onClick={() => setYoutubeUnblocked({ ...youtubeUnblocked, [vid.id]: true })}
                                className="luxury-btn px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-black font-bold text-xs cursor-pointer"
                              >
                                Video laden
                              </button>
                              <button
                                onClick={() => handleSaveCookieConsent('all')}
                                className="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition cursor-pointer"
                              >
                                Alle erlauben
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 className="font-cinzel text-lg font-bold text-slate-100 group-hover:text-blue-200 transition-colors mb-2">{vid.title}</h4>
                        <p className="text-slate-400 text-xs leading-relaxed">{vid.description}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 6. ÜBER FABSMAGIC (BIO, JUGENDMEISTERSCHAFT, MZVD) */}
        {activeTab === 'ueber-mich' && (
          <div className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto animate-fadeIn">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <span className="text-blue-400 text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase mb-3 block">Hinter den Kulissen</span>
              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-wide text-slate-50 leading-tight mb-5">{customTexts['ueber-mich']?.title || 'Über FabsMagic – Fabian Stucky'}</h1>
              <div className="flex items-center justify-center gap-3 mb-7">
                <span className="w-14 h-px bg-gradient-to-r from-transparent to-blue-400/80" />
                <span className="w-1.5 h-1.5 rotate-45 bg-blue-300/90" />
                <span className="w-14 h-px bg-gradient-to-l from-transparent to-blue-400/80" />
              </div>

              {/* Sub-tabs for Über FabsMagic, Jugendmeisterschaft, MZvD */}
              <div className="inline-flex p-1.5 rounded-full bg-[#0f1522] border border-blue-400/25 shadow-xl flex-wrap justify-center gap-1">
                <button
                  onClick={() => setAboutSubTab('bio')}
                  className={`px-5 py-2.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    aboutSubTab === 'bio' ? 'bg-blue-500 text-black shadow-lg' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Über FabsMagic
                </button>
                <button
                  onClick={() => setAboutSubTab('jugendmeisterschaft')}
                  className={`px-5 py-2.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    aboutSubTab === 'jugendmeisterschaft' ? 'bg-blue-500 text-black shadow-lg' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Jugendmeisterschaft
                </button>
                <button
                  onClick={() => setAboutSubTab('mzvd')}
                  className={`px-5 py-2.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    aboutSubTab === 'mzvd' ? 'bg-blue-500 text-black shadow-lg' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  MZvD
                </button>
              </div>
            </div>

            {aboutSubTab === 'bio' && (
              <div className="luxury-card p-8 sm:p-12 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] hover:border-blue-400/40 flex flex-col lg:flex-row items-center gap-10 animate-fadeIn">
                <div className="flex-1 space-y-6">
                  <div className="mb-4 pb-4 border-b border-white/[0.08]">
                    <div>
                      <h3 className="font-cinzel text-2xl font-semibold text-slate-100">Fabian Stucky</h3>
                      <p className="text-blue-400 text-xs font-medium mt-1">20 Jahre alt · FabsMagic</p>
                    </div>
                  </div>

                  <div className="space-y-4 text-slate-300 text-base leading-relaxed">
                    <p className="font-semibold text-blue-200">
                      {bioContent.intro}
                    </p>
                    
                    <h4 className="font-semibold text-lg text-blue-400 pt-2">Wie ist Fabian zum Zaubern gekommen?</h4>
                    
                    <p>
                      {bioContent.p1}
                    </p>
                    
                    <p>
                      {bioContent.p2}
                    </p>
                  </div>
                </div>

                <div 
                  onClick={() => setSelectedImage(customMenuImages['ueber-mich'] || '/assets/aistudio/_ber_Mich_96ce5c5d.jpg')}
                  className="luxury-img-frame w-full lg:w-96 aspect-[3/4] rounded-3xl bg-black border border-blue-400/35 hover:border-blue-300/70 shrink-0 shadow-2xl cursor-pointer group relative transition-colors duration-300"
                >
                  <img 
                    src={customMenuImages['ueber-mich'] || "/assets/aistudio/_ber_Mich_96ce5c5d.jpg"} 
                    alt="Fabian Stucky - Über FabsMagic" 
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60" />
                </div>
              </div>
            )}

            {aboutSubTab === 'jugendmeisterschaft' && (
              <div className="space-y-8 animate-fadeIn">
                <div className="luxury-card p-8 sm:p-12 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] hover:border-blue-400/40 flex flex-col md:flex-row items-center gap-8">
                  <div 
                    onClick={() => setSelectedImage('/assets/aistudio/Meisterschaft_Quadratisch_12cc9834.png')}
                    className="luxury-img-frame w-56 h-56 sm:w-64 sm:h-64 rounded-3xl bg-white border border-blue-400/40 hover:border-blue-300/75 shrink-0 shadow-2xl cursor-pointer group flex items-center justify-center transition-colors duration-300"
                  >
                    <img src="/assets/aistudio/Meisterschaft_Quadratisch_12cc9834.png" alt="Jugendmeisterschaft" className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700" />
                  </div>
                  <div className="flex-1 text-left space-y-4">
                    <h3 className="font-cinzel text-2xl sm:text-3xl font-semibold text-slate-100">Preisträger der Deutschen Jugendmeisterschaft</h3>
                    <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
                      Am 10. bis 12. November 2023 fanden in Landau in der Pfalz die Deutschen Jugendmeisterschaften der Zauberkunst statt. Für diesen Wettbewerb kreierte Fabian einen einzigartigen Act, mit dem er in der Sparte Allgemeine Magie den 2. Platz belegte.
                    </p>
                  </div>
                </div>

                {/* Jugendmeisterschaft Two Photos Below */}
                <div className="grid sm:grid-cols-2 gap-6">
                  {[
                    '/assets/aistudio/Jugendmeisterschaft_1_abed4aae.jpg',
                    '/assets/aistudio/Jugendmeisterschaft_3_5c4d912a.jpg',
                  ].map((src, i) => (
                    <div 
                      key={i} 
                      onClick={() => setSelectedImage(src)}
                      className="luxury-card luxury-img-frame aspect-[16/10] rounded-2xl bg-black border border-white/[0.08] hover:border-blue-400/50 cursor-pointer group"
                    >
                      <img src={src} alt="Jugendmeisterschaft Moment" className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {aboutSubTab === 'mzvd' && (
              <div className="space-y-8 animate-fadeIn">
                <div className="luxury-card p-8 sm:p-12 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] hover:border-blue-400/40 flex flex-col md:flex-row items-center gap-8">
                  <div 
                    onClick={() => setSelectedImage('/assets/aistudio/MZvD_quadratisch_8071ab5f.png')}
                    className="luxury-img-frame w-56 h-56 sm:w-64 sm:h-64 rounded-3xl bg-white border border-blue-400/40 hover:border-blue-300/75 shrink-0 shadow-2xl cursor-pointer group flex items-center justify-center transition-colors duration-300"
                  >
                    <img src="/assets/aistudio/MZvD_quadratisch_8071ab5f.png" alt="Mitglied im MZvD" className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700" />
                  </div>
                  <div className="flex-1 text-left space-y-4">
                    <h3 className="font-cinzel text-2xl sm:text-3xl font-bold text-slate-100">Internationale Zauberervereinigung (MZvD)</h3>
                    <div className="text-slate-300 text-base sm:text-lg leading-relaxed space-y-4">
                      <p>
                        Seit November 2023 ist Fabian Mitglied im Magischen Zirkel von Deutschland (MZvD). Der MZvD ist die renommierteste Vereinigung für Zauberkünstler im deutschsprachigen Raum, eingebunden in die Vereinigung Internationaler Zauberkünstler, und steht für höchste magische Qualität und Professionalität. Er fördert den Austausch unter Magiern und bietet wertvolle Möglichkeiten zur Weiterentwicklung. Durch regelmäßige Treffen und Fortbildungen erhält er immer wieder neue Impulse, um seine Kunst zu verfeinern und sein Publikum aufs Neue zu begeistern.
                      </p>
                      <p>
                        Dadurch ist Fabian im Ortszirkel Karlsruhe aktiv, wo er sich mit anderen Zauberbegeisterten austauscht und gemeinsam neue Ideen entwickelt. Seit zwei Jahren übernimmt er dort auch die Aufgabe des Gästebetreuers.
                      </p>
                    </div>
                  </div>
                </div>

                {/* MZVD Two Photos Below */}
                <div className="grid sm:grid-cols-2 gap-6">
                  {[
                    '/assets/aistudio/Mitglied_im_MZvD_2_982f49f6.jpg',
                    '/assets/aistudio/Mitglied_im_MZvD_3_aa0e077a.jpg',
                  ].map((src, i) => (
                    <div 
                      key={i} 
                      onClick={() => setSelectedImage(src)}
                      className="luxury-card luxury-img-frame aspect-[16/10] rounded-2xl bg-black border border-slate-800 hover:border-blue-400/60 cursor-pointer group"
                    >
                      <img src={src} alt="MZvD Moment" className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-700" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 7. KONTAKT */}
        {activeTab === 'kontakt' && (
          <div className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto animate-fadeIn">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <span className="text-blue-400 text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase mb-3 block">Unverbindlich anfragen</span>
              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-wide text-slate-50 leading-tight mb-4">Kontakt</h1>
              <div className="flex items-center justify-center gap-3 mb-5">
                <span className="w-14 h-px bg-gradient-to-r from-transparent to-blue-400/80" />
                <span className="w-1.5 h-1.5 rotate-45 bg-blue-300/90" />
                <span className="w-14 h-px bg-gradient-to-l from-transparent to-blue-400/80" />
              </div>
              <p className="text-slate-400">
                {customTexts.kontakt?.desc || 'Buchen Sie FabsMagic für Ihr unvergessliches Event.'}
              </p>
            </div>

            <div className="luxury-card p-8 sm:p-12 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] hover:border-blue-400/40 space-y-8">
              <div className="text-center border-b border-white/[0.08] pb-6">
                <h3 className="font-cinzel text-2xl font-semibold text-slate-100">Fabian Stucky – FabsMagic</h3>
                <p className="text-sm text-slate-400 mt-1.5">Persönliche Anfragen &amp; Buchungen direkt per Telefon und E-Mail</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <a
                  href="tel:+491792302547"
                  className="group p-6 rounded-2xl bg-slate-950/70 border border-white/[0.07] hover:border-blue-400/45 transition-all duration-300 flex items-center gap-4"
                >
                  <div className="p-3.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 group-hover:bg-blue-500/20 group-hover:border-blue-400/50 group-hover:scale-105 transition-all duration-300 shrink-0">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 uppercase font-semibold tracking-wider">Telefon</div>
                    <div className="text-slate-100 font-semibold group-hover:text-white transition mt-0.5 tabular-nums">+49 179 2302547</div>
                  </div>
                </a>

                <a
                  href="mailto:fabsmagic1@gmail.com"
                  className="group p-6 rounded-2xl bg-slate-950/70 border border-white/[0.07] hover:border-blue-400/45 transition-all duration-300 flex items-center gap-4"
                >
                  <div className="p-3.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 group-hover:bg-blue-500/20 group-hover:border-blue-400/50 group-hover:scale-105 transition-all duration-300 shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-slate-400 uppercase font-semibold tracking-wider">E-Mail</div>
                    <div className="text-slate-100 font-semibold group-hover:text-white transition mt-0.5 break-all">fabsmagic1@gmail.com</div>
                  </div>
                </a>

                <div className="sm:col-span-2 group p-6 rounded-2xl bg-slate-950/70 border border-white/[0.07] hover:border-blue-400/35 transition-all duration-300 flex items-center sm:justify-center gap-4">
                  <div className="p-3.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 group-hover:bg-blue-500/20 group-hover:border-blue-400/50 transition-all duration-300 shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 uppercase font-semibold tracking-wider">Einsatzgebiet</div>
                    <div className="text-slate-100 font-semibold mt-0.5">Deutschland, Österreich und Schweiz</div>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
                <a
                  href="mailto:fabsmagic1@gmail.com"
                  className="luxury-btn w-full sm:w-auto px-8 py-3.5 rounded-full bg-gradient-to-r from-blue-600 to-blue-500 text-black font-bold text-sm shadow-lg inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Mail className="w-4 h-4" />
                  <span>E-Mail schreiben</span>
                </a>
                <a
                  href="tel:+491792302547"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-slate-700 hover:border-blue-400/50 font-semibold text-sm transition inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Phone className="w-4 h-4 text-blue-400" />
                  <span>Jetzt anrufen</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* 8. TERMINE */}
        {activeTab === 'termine' && (
          <div className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto animate-fadeIn">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <span className="text-blue-400 text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase mb-3 block">Live on Stage</span>
              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-wide text-slate-50 leading-tight mb-4">{customTexts.termine?.title || 'Termine'}</h1>
              <div className="flex items-center justify-center gap-3 mb-5">
                <span className="w-14 h-px bg-gradient-to-r from-transparent to-blue-400/80" />
                <span className="w-1.5 h-1.5 rotate-45 bg-blue-300/90" />
                <span className="w-14 h-px bg-gradient-to-l from-transparent to-blue-400/80" />
              </div>
              <p className="text-slate-400">{customTexts.termine?.desc || 'Öffentliche Auftritte und Live-Shows von FabsMagic.'}</p>

            </div>

            <div className="space-y-6">
              {termineList.length === 0 ? (
                <div className="p-8 sm:p-10 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] text-center space-y-2">
                  <Calendar className="w-7 h-7 text-blue-400 mx-auto mb-2 opacity-80" />
                  <p className="text-slate-200 font-semibold text-base">Aktuell sind keine öffentlichen Termine eingetragen.</p>
                  <p className="text-slate-400 text-sm">Neue Live-Termine werden hier rechtzeitig veröffentlicht.</p>
                </div>
              ) : (
              termineList.map((show, idx) => (
                <motion.div
                  key={show.id}
                  initial={{ opacity: 0, y: 18, scale: 0.982 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.5, delay: Math.min(idx * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => setSelectedShowDetails(show)}
                  className="luxury-card p-6 sm:p-8 rounded-3xl bg-[#0f1522]/85 border border-white/[0.08] hover:border-blue-400/50 cursor-pointer group flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
                >
                  <div className="flex items-start md:items-center gap-5 w-full md:w-auto">
                    <div className="px-4 py-3 rounded-2xl bg-blue-500/10 border border-blue-400/25 group-hover:bg-blue-500/15 group-hover:border-blue-400/50 transition-colors duration-300 text-center shrink-0 min-w-[96px]">
                      <Calendar className="w-5 h-5 text-blue-400 mx-auto mb-1" />
                      <span className="text-xs font-bold text-blue-400 block tabular-nums">{show.date}</span>
                      <span className="text-[11px] text-slate-400 block mt-0.5 tabular-nums">{show.time}</span>
                    </div>
                    <div className="space-y-1.5 flex-1">
                      <h3 className="font-cinzel text-xl font-semibold text-slate-100 group-hover:text-blue-200 transition-colors duration-300">{show.title}</h3>
                      <div className="flex items-center gap-2 text-xs text-slate-400 font-medium flex-wrap">
                        <span className="inline-flex items-center gap-1.5 text-slate-300">
                          <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                          <span>{show.location}</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-blue-400/90 font-semibold">{show.status}</span>
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2 max-w-xl pt-1 leading-relaxed">{show.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto justify-end shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-white/[0.07]">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedShowDetails(show);
                      }}
                      className="luxury-btn w-full md:w-auto px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-black font-bold text-xs shadow-lg flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <span>Details &amp; Tickets</span>
                      <ChevronRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                    </button>
                  </div>
                </motion.div>
              ))
              )}
            </div>

            <div className="mt-14 text-center space-y-3">
              <h3 className="font-cinzel text-xl sm:text-2xl font-semibold text-slate-100 tracking-wide">
                Weitere öffentliche Termine für 2027 sind in Planung
              </h3>
              <p>
                <a 
                  href="/kontakt"
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveTab('kontakt');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-blue-400 hover:text-blue-300 underline underline-offset-4 transition cursor-pointer"
                >
                  <span>Show anfragen für eine öffentliche Veranstaltung</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </a>
              </p>
            </div>
          </div>
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Show Details Modal */}
      {selectedShowDetails && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-md">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="w-full max-w-lg p-8 rounded-3xl bg-slate-950 border border-blue-500/40 shadow-2xl space-y-6 relative"
          >
            <button 
              onClick={() => setSelectedShowDetails(null)}
              className="absolute top-6 right-6 p-2 rounded-full bg-slate-900 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-3">
              <span className="text-xs font-bold text-blue-400 uppercase tracking-widest block">{selectedShowDetails.status}</span>
              <h3 className="font-cinzel text-2xl font-bold text-white">{selectedShowDetails.title}</h3>
              
              <div className="flex flex-wrap gap-4 text-xs text-slate-300 pt-2 pb-4 border-b border-slate-800">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-blue-400" />
                  <span>{selectedShowDetails.date} • {selectedShowDetails.time}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-blue-400" />
                  <span>{selectedShowDetails.location}</span>
                </div>
              </div>

              <div className="text-slate-300 text-sm leading-relaxed pt-2">
                <h4 className="font-bold text-slate-200 mb-2">Über diese Show:</h4>
                <p>{selectedShowDetails.description}</p>
              </div>
            </div>

            {selectedShowDetails.ticketUrl && (
              <div className="pt-4">
                <a
                  href={selectedShowDetails.ticketUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-black font-bold text-xs shadow-lg transition text-center flex items-center justify-center gap-2"
                >
                  <span>Zur Veranstaltung / Tickets ↗</span>
                </a>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-gradient-to-b from-[#080b12] to-black border-t border-white/[0.08] py-8 mt-auto">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-10 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-6">
            <div className="flex items-center justify-self-center lg:justify-self-start">
              <MagicLogo onClick={() => setActiveTab('startseite')} className="h-10 sm:h-11" />
            </div>

            {/* Centered Auszeichnungen & Mitgliedschaften */}
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 justify-self-center">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('ueber-mich');
                  setAboutSubTab('jugendmeisterschaft');
                }}
                className="group flex items-center gap-3 px-3.5 py-2 rounded-xl bg-slate-950/80 border border-white/10 hover:border-blue-400/45 transition-all duration-300 cursor-pointer"
              >
                <img
                  src="/assets/aistudio/2_Platz_schwarz-removebg-preview_1__049c0769.png"
                  alt="2. Platz Deutsche Jugendmeisterschaft in Allgemeine Magie 2023"
                  className="h-9 sm:h-10 w-auto object-contain opacity-90 group-hover:opacity-100 transition-opacity"
                />
                <div className="text-left">
                  <div className="text-[9.5px] uppercase tracking-wider text-blue-400/85 font-semibold">
                    Deutsche Jugendmeisterschaft
                  </div>
                  <div className="text-[11px] text-slate-300 group-hover:text-white transition-colors">
                    2. Platz Allgemeine Magie 2023
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('ueber-mich');
                  setAboutSubTab('mzvd');
                }}
                className="group flex items-center gap-3 px-3.5 py-2 rounded-xl bg-slate-950/80 border border-white/10 hover:border-blue-400/45 transition-all duration-300 cursor-pointer"
              >
                <div className="rounded-lg bg-white/95 px-2 py-1 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/aistudio/images-removebg-preview_aae4733d.png"
                    alt="Mitglied im Magischen Zirkel von Deutschland (MZvD)"
                    className="h-7 sm:h-8 w-auto object-contain"
                  />
                </div>
                <div className="text-left">
                  <div className="text-[9.5px] uppercase tracking-wider text-blue-400/85 font-semibold">
                    Mitglied im MZvD
                  </div>
                  <div className="text-[11px] text-slate-300 group-hover:text-white transition-colors">
                    Internationale Zauberervereinigung
                  </div>
                </div>
              </button>
            </div>

            {/* Social Media Icons */}
            <div className="flex items-center gap-3 justify-self-center lg:justify-self-end">
              <a 
                href="https://www.instagram.com/fabs_magic" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="w-9 h-9 rounded-full bg-slate-900/90 hover:bg-blue-600/20 border border-white/10 hover:border-blue-400/50 flex items-center justify-center text-slate-400 hover:text-white transition shadow-lg"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
              </a>
              <a 
                href="https://www.facebook.com/fabian.stucky.31" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="w-9 h-9 rounded-full bg-slate-900/90 hover:bg-blue-600/20 border border-white/10 hover:border-blue-400/50 flex items-center justify-center text-slate-400 hover:text-white transition shadow-lg"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M9 8H6v4h3v12h5V12h3.642L18 8h-4V6.333C14 5.373 14.5 5 15.5 5H18V0h-3.808C10.59 0 9 1.588 9 4.615V8z"/></svg>
              </a>
            </div>
          </div>

          <div className="pt-5 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="text-xs text-slate-500 flex items-center gap-3">
              <span>© {new Date().getFullYear()} FabsMagic (Fabian Stucky). Alle Rechte vorbehalten.</span>
              {/* Discreet Admin Trigger */}
              <button
                onClick={() => {
                  if (isAdminLoggedIn) {
                    setAdminDashboardOpen(true);
                  } else {
                    setShowAdminLoginModal(true);
                  }
                }}
                title="Admin Login"
                className="p-1 rounded bg-slate-900/50 hover:bg-slate-800 text-slate-600 hover:text-blue-400 transition cursor-pointer"
              >
                🔒
              </button>
            </div>

            <div className="flex flex-wrap justify-center gap-6 text-xs text-slate-400">
              <button onClick={() => setFooterModal('impressum')} className="hover:text-white transition bg-transparent border-none cursor-pointer text-xs text-slate-400">Impressum</button>
              <button onClick={() => setFooterModal('datenschutz')} className="hover:text-white transition bg-transparent border-none cursor-pointer text-xs text-slate-400">Datenschutz</button>
              <button onClick={() => setCookieConsent('unset')} className="hover:text-white transition bg-transparent border-none cursor-pointer text-xs text-slate-400">Cookie-Einstellungen</button>
            </div>
          </div>
        </div>
      </footer>

      {/* Footer Legal Modal */}
      {footerModal && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-md" onClick={() => setFooterModal(null)}>
          <div className="w-full max-w-2xl p-8 rounded-3xl bg-slate-950 border border-blue-500/40 shadow-2xl space-y-6 relative max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <button 
              onClick={() => setFooterModal(null)}
              className="absolute top-6 right-6 p-2 rounded-full bg-slate-900 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            {footerModal === 'impressum' ? (
              <div className="space-y-4 text-slate-300 text-xs sm:text-sm leading-relaxed">
                <h3 className="font-cinzel text-xl font-bold text-white mb-4">Impressum</h3>
                <p className="font-semibold text-slate-200">Angaben gemäß § 5 DDG (Digitale-Dienste-Gesetz):</p>
                <p>
                  Fabian Stucky (FabsMagic)<br />
                  Zauberkünstler &amp; Illusionist<br />
                  {siteSettings.streetAddress ? siteSettings.streetAddress : '[Straße und Hausnummer im Admin-Bereich unter „SEO & Einstellungen“ ergänzen]'}<br />
                  {siteSettings.cityPostal ? siteSettings.cityPostal : '[PLZ und Ort im Admin-Bereich ergänzen]'}<br />
                  Deutschland
                </p>
                <p className="font-semibold text-slate-200 pt-2">Kontakt:</p>
                <p>
                  Telefon: +49 179 2302547<br />
                  E-Mail: fabsmagic1@gmail.com
                </p>
                <p className="font-semibold text-slate-200 pt-2">Steuerliche Angaben:</p>
                <p>
                  {siteSettings.taxNote || 'Kleinunternehmer gemäß § 19 UStG (keine Ausweisung der Umsatzsteuer)'}
                </p>
                <p className="font-semibold text-slate-200 pt-2">Mitgliedschaften:</p>
                <p>
                  Mitglied im Magischen Zirkel von Deutschland (MZvD)
                </p>
                <p className="font-semibold text-slate-200 pt-2">Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV:</p>
                <p>
                  Fabian Stucky (Anschrift wie oben)
                </p>
                <p className="font-semibold text-slate-200 pt-2">Streitschlichtung:</p>
                <p>
                  Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit. Fabian Stucky (FabsMagic) ist nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
                </p>
                <p className="font-semibold text-slate-200 pt-2">Haftung für Links &amp; Urheberrecht:</p>
                <p>
                  Trotz sorgfältiger inhaltlicher Kontrolle wird keine Haftung für die Inhalte externer Links übernommen. Für den Inhalt der verlinkten Seiten sind ausschließlich deren Betreiber verantwortlich. Alle auf dieser Website veröffentlichten Texte, Bilder und Videos unterliegen dem deutschen Urheberrecht.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-slate-300 text-xs sm:text-sm leading-relaxed">
                <h3 className="font-cinzel text-xl font-bold text-white mb-4">Datenschutzerklärung</h3>
                <p className="font-semibold text-slate-200">1. Datenschutz auf einen Blick &amp; Verantwortlicher</p>
                <p>
                  Diese Hinweise geben einen Überblick darüber, was mit Ihren personenbezogenen Daten passiert, wenn Sie diese Website besuchen. Verantwortlich für die Datenverarbeitung auf dieser Website ist Fabian Stucky (FabsMagic). Die vollständigen Kontaktdaten finden Sie im Impressum.
                </p>
                <p className="font-semibold text-slate-200 pt-2">2. Datenerfassung bei E-Mail- oder Telefon-Anfragen</p>
                <p>
                  Wenn Sie per E-Mail oder Telefon eine Showanfrage stellen, werden Ihre angegebenen Kontaktdaten zur Bearbeitung der Anfrage und für den Fall von Anschlussfragen gespeichert (Art. 6 Abs. 1 lit. b DSGVO). Eine Weitergabe an Dritte erfolgt nicht ohne Ihre ausdrückliche Einwilligung.
                </p>
                <p className="font-semibold text-slate-200 pt-2">3. Lokale Speicherung (Cookies &amp; LocalStorage)</p>
                <p>
                  Diese Website speichert technisch notwendige Einstellungen (wie Ihre Cookie-Entscheidung) lokal in Ihrem Browser. Sie können Ihre Einwilligung für optionale externe Medien jederzeit über den Link „Cookie-Einstellungen“ im Footer ändern oder widerrufen.
                </p>
                <p className="font-semibold text-slate-200 pt-2">4. Verwendung von YouTube-Videos (2-Klick-Lösung)</p>
                <p>
                  Diese Website bindet Videos der Plattform YouTube (Google Ireland Limited) ein. Die Videos werden aus Datenschutzgründen erst geladen, wenn Sie dem Laden aktiv über den Cookie-Banner oder direkt am Video zustimmen (Art. 6 Abs. 1 lit. a DSGVO). Erst danach wird eine Verbindung zu den Servern von YouTube hergestellt.
                </p>
                <p className="font-semibold text-slate-200 pt-2">5. Ihre Rechte nach DSGVO</p>
                <p>
                  Sie haben jederzeit das Recht auf unentgeltliche Auskunft über Herkunft, Empfänger und Zweck Ihrer gespeicherten personenbezogenen Daten sowie ein Recht auf Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch. Zudem steht Ihnen ein Beschwerderecht bei der zuständigen Datenschutz-Aufsichtsbehörde zu.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Login Modal */}
      {showAdminLoginModal && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-md">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="w-full max-w-md p-8 rounded-3xl bg-slate-950 border border-blue-500/40 shadow-2xl space-y-6 relative"
          >
            <button 
              onClick={() => setShowAdminLoginModal(false)}
              className="absolute top-6 right-6 p-2 rounded-full bg-slate-900 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto mb-2">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-cinzel text-xl font-bold text-white">Inhaber-Login</h3>
            </div>

            <form onSubmit={handlePasswordAdminLogin} className="space-y-4">
              <div>
                <input
                  type="password"
                  required
                  autoFocus
                  aria-label="Passwort"
                  autoComplete="current-password"
                  placeholder="Passwort"
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              {adminLoginError && (
                <p className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-xl p-3 text-center">
                  {adminLoginError}
                </p>
              )}
              <button
                type="submit"
                disabled={adminAuthLoading}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-black font-bold text-xs shadow-lg transition cursor-pointer"
              >
                {adminAuthLoading ? 'Anmeldung läuft…' : 'Anmelden'}
              </button>
            </form>
          </motion.div>
        </div>
      )}

      {/* Admin Dashboard Modal */}
      {adminDashboardOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 overflow-y-auto p-4 sm:p-8 backdrop-blur-md">
          <div className="w-full max-w-3xl mx-auto p-8 rounded-3xl bg-slate-950 border border-blue-500/40 shadow-2xl space-y-8 relative my-12">
            <button 
              onClick={() => setAdminDashboardOpen(false)}
              className="absolute top-6 right-6 p-2 rounded-full bg-slate-900 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="font-cinzel text-2xl font-bold text-white">Webseiten-Bearbeitungsmodus</h3>
                <p className="text-xs text-slate-400">Willkommen, Fabian! Verwalte Termine und Menü-Texte.</p>
              </div>
              <button
                onClick={handleAdminLogout}
                className="px-4 py-2 rounded-xl bg-red-500/20 text-red-400 hover:bg-red-500/30 text-xs font-bold transition border border-red-500/30"
              >
                Abmelden
              </button>
            </div>

            {/* Admin Tabs */}
            <div className="flex gap-2 border-b border-slate-800 pb-4 flex-wrap">
              <button
                onClick={() => setAdminTab('uebersicht')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'uebersicht' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Übersicht
              </button>
              <button
                onClick={() => setAdminTab('termine')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'termine' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Termine ({termineList.length})
              </button>
              <button
                onClick={() => setAdminTab('texte')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'texte' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Texte & Menüs
              </button>
              <button
                onClick={() => setAdminTab('programmeTab')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'programmeTab' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Programme & Bio
              </button>
              <button
                onClick={() => setAdminTab('bilder')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'bilder' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Medien & Bilder
              </button>
              <button
                onClick={() => setAdminTab('videosTab')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'videosTab' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Videos ({videosList.length})
              </button>
              <button
                onClick={() => setAdminTab('anfragen')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'anfragen' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Anfragen ({inquiriesList.length})
              </button>
              <button
                onClick={() => setAdminTab('bewertungenTab')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'bewertungenTab' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Bewertungen ({reviewsList.length})
              </button>
              <button
                onClick={() => setAdminTab('seosettings')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  adminTab === 'seosettings' ? 'bg-blue-600 text-black shadow-lg' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                SEO & Einstellungen
              </button>
            </div>

            {adminTab === 'uebersicht' ? (
              <div className="space-y-6 animate-fadeIn">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase">Veröffentlichte Seiten</span>
                    <div className="text-3xl font-cinzel font-bold text-blue-400">8</div>
                    <div className="text-[10px] text-emerald-400">Alle online & aktiv</div>
                  </div>
                  <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase">Aktive Shows / Termine</span>
                    <div className="text-3xl font-cinzel font-bold text-blue-400">{termineList.length}</div>
                    <div className="text-[10px] text-blue-400">Live im Kalender</div>
                  </div>
                  <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase">Kontaktanfragen</span>
                    <div className="text-3xl font-cinzel font-bold text-blue-400">{inquiriesList.length}</div>
                    <div className="text-[10px] text-emerald-400">Eingegangen</div>
                  </div>
                </div>
                <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                  <h4 className="font-cinzel text-base font-bold text-white">Schnellzugriff & CMS Status</h4>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <button onClick={() => setAdminTab('termine')} className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-blue-500 transition text-left flex items-center justify-between">
                      <div>
                        <div className="font-bold text-sm text-slate-200">Termine verwalten</div>
                        <div className="text-xs text-slate-400">Shows & Tickets hinzufügen</div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-blue-400" />
                    </button>
                    <button onClick={() => setAdminTab('texte')} className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-blue-500 transition text-left flex items-center justify-between">
                      <div>
                        <div className="font-bold text-sm text-slate-200">Texte & Menüs</div>
                        <div className="text-xs text-slate-400">Überschriften & Inhalte anpassen</div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-blue-400" />
                    </button>
                    <button onClick={() => setAdminTab('anfragen')} className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-blue-500 transition text-left flex items-center justify-between">
                      <div>
                        <div className="font-bold text-sm text-slate-200">Kontaktanfragen</div>
                        <div className="text-xs text-slate-400">Kundenanfragen einsehen</div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-blue-400" />
                    </button>
                    <button onClick={() => setAdminTab('seosettings')} className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-blue-500 transition text-left flex items-center justify-between">
                      <div>
                        <div className="font-bold text-sm text-slate-200">SEO & Einstellungen</div>
                        <div className="text-xs text-slate-400">Metadaten & Website-Status</div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-blue-400" />
                    </button>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-slate-900 border border-blue-500/40 space-y-4">
                  <div>
                    <h4 className="font-cinzel text-base font-bold text-white">Webseite als ZIP-Datei herunterladen (Export)</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Laden Sie hier die komplett fertige Webseite für Ihren Webspace (FTP / IONOS / Strato / Netlify) oder den gesamten Quellcode mit einem Klick herunter:
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <a
                      href="/api/export-fertige-webseite.zip"
                      download="fabsmagic-fertige-webseite.zip"
                      className="p-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-black font-bold text-xs shadow-lg transition flex items-center justify-between no-underline"
                    >
                      <div>
                        <div className="text-sm font-extrabold">1. Fertige Webseite (.zip)</div>
                        <div className="text-[11px] font-medium opacity-80">Direkt fertig zum Hochladen per FTP auf Ihren Server</div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" />
                    </a>
                    <a
                      href="/api/export-quellcode.zip"
                      download="fabsmagic-quellcode.zip"
                      className="p-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-100 font-bold text-xs transition flex items-center justify-between no-underline"
                    >
                      <div>
                        <div className="text-sm font-bold text-blue-300">2. Kompletter Quellcode (.zip)</div>
                        <div className="text-[11px] font-normal text-slate-400">Alle Projektdateien für Entwickler &amp; GitHub</div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-blue-400 shrink-0" />
                    </a>
                  </div>
                </div>
              </div>
            ) : adminTab === 'termine' ? (
              <div className="space-y-8 animate-fadeIn">
                {!showsInitializedInCloud && termineList.length > 0 && (
                  <div className="p-4 rounded-2xl bg-blue-950/40 border border-blue-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="text-xs text-slate-200">
                      <span className="font-bold text-blue-300 block">Cloud-Synchronisierung noch nicht gestartet</span>
                      Übertrage deine aktuellen {termineList.length} Termine unverändert in Firebase, damit sie auf allen Geräten erscheinen.
                    </div>
                    <button
                      type="button"
                      onClick={handleSyncCurrentTermineToCloud}
                      className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-black font-bold text-xs shadow transition shrink-0 cursor-pointer"
                    >
                      Aktuelle Termine für alle Geräte veröffentlichen
                    </button>
                  </div>
                )}

                {saveSuccessMsg && (
                  <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/50 text-emerald-300 text-xs font-bold text-center">
                    {saveSuccessMsg}
                  </div>
                )}

                {/* Add Termin Section */}
                <div className="space-y-4">
                  <h4 className="font-cinzel text-lg font-bold text-blue-400">Neuen Termin hinzufügen</h4>
                  <form onSubmit={handleAddTermin} className="grid sm:grid-cols-2 gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Show-Titel</label>
                      <input 
                        type="text"
                        required
                        placeholder="z.B. Große Magie Gala"
                        value={newShowTitle}
                        onChange={(e) => setNewShowTitle(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Datum</label>
                      <input 
                        type="text"
                        required
                        placeholder="z.B. 25. Mrz 2027"
                        value={newShowDate}
                        onChange={(e) => setNewShowDate(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Uhrzeit</label>
                      <input 
                        type="text"
                        placeholder="z.B. 20:00 Uhr"
                        value={newShowTime}
                        onChange={(e) => setNewShowTime(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Ort / Halle</label>
                      <input 
                        type="text"
                        placeholder="z.B. Stadthalle Karlsruhe"
                        value={newShowLocation}
                        onChange={(e) => setNewShowLocation(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Status / Tickets</label>
                      <select
                        value={newShowStatus}
                        onChange={(e) => setNewShowStatus(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      >
                        <option value="Tickets verfügbar">Tickets verfügbar</option>
                        <option value="Wenige Tickets">Wenige Tickets</option>
                        <option value="Ausverkauft">Ausverkauft</option>
                        <option value="Freier Eintritt">Freier Eintritt</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Ticket-Link (Webseite zum Weiterleiten für Tickets)</label>
                      <input 
                        type="url"
                        placeholder="https://www.ticket-shop.de/veranstaltung"
                        value={newShowTicketUrl}
                        onChange={(e) => setNewShowTicketUrl(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Beschreibung / Weitere Infos zur Show</label>
                      <textarea 
                        rows={3}
                        placeholder="Details über die Show, Einlasszeit, Highlights..."
                        value={newShowDescription}
                        onChange={(e) => setNewShowDescription(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2 pt-2">
                      <button
                        type="submit"
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-black font-bold text-xs shadow-lg transition"
                      >
                        Termin veröffentlichen
                      </button>
                    </div>
                  </form>
                </div>

                {/* Manage Existing Termine */}
                <div className="space-y-4">
                  <h4 className="font-cinzel text-lg font-bold text-blue-400">Bestehende Termine verwalten</h4>
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                    {termineList.length === 0 ? (
                      <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400 text-center">
                        Noch keine Termine eingetragen. Füge oben deinen ersten Termin hinzu – er bleibt dauerhaft gespeichert, bis du ihn selbst wieder entfernst.
                      </div>
                    ) : (
                    termineList.map((show) => (
                      <div key={show.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold text-sm text-slate-200">{show.title}</div>
                          <div className="text-xs text-slate-400">{show.date} • {show.time} • {show.location} • <span className="text-blue-400">{show.status}</span></div>
                          {show.ticketUrl && <div className="text-[10px] text-blue-400 mt-1 truncate max-w-xs">Link: {show.ticketUrl}</div>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleStartEditTermin(show)}
                            className="px-3 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 text-xs font-bold transition border border-blue-500/30"
                          >
                            Bearbeiten
                          </button>
                          <button
                            onClick={() => handleDeleteTermin(show.id)}
                            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 text-xs font-bold transition border border-red-500/30"
                          >
                            Löschen
                          </button>
                        </div>
                      </div>
                    ))
                    )}
                  </div>
                </div>
              </div>
            ) : adminTab === 'texte' ? (
              <div className="space-y-6 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-cinzel text-lg font-bold text-blue-400">Menü-Texte & Inhalte bearbeiten</h4>
                    <p className="text-xs text-slate-400">Wählen Sie einen Bereich aus und passen Sie die Überschriften und Beschreibungen direkt an.</p>
                  </div>
                  <button
                    onClick={handleSaveAllTexts}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-bold text-xs shadow-lg transition hover:scale-105 shrink-0"
                  >
                    Änderungen speichern
                  </button>
                </div>

                {saveSuccessMsg && (
                  <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/50 text-emerald-300 text-xs font-bold text-center animate-bounce">
                    {saveSuccessMsg}
                  </div>
                )}
                
                <div className="space-y-6 max-h-[55vh] overflow-y-auto pr-2">
                  {[
                    { key: 'startseite', defaultLabel: 'Startseite' },
                    { key: 'anaesse', defaultLabel: 'Anlässe' },
                    { key: 'programme', defaultLabel: 'Programme' },
                    { key: 'grossillusionsshow', defaultLabel: 'NEU Großillusionsshow' },
                    { key: 'zauberworkshop', defaultLabel: 'NEU Zauberworkshop' },
                    { key: 'impressionen', defaultLabel: 'Impressionen' },
                    { key: 'ueber-mich', defaultLabel: 'Über FabsMagic' },
                    { key: 'kontakt', defaultLabel: 'Kontakt' },
                    { key: 'termine', defaultLabel: 'Termine' },
                  ].map((sec) => (
                    <div key={sec.key} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                      <h5 className="font-bold text-sm text-blue-400 uppercase tracking-wide">Bereich: {sec.defaultLabel}</h5>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Menü-Name (Navigation)</label>
                          <input 
                            type="text"
                            value={customTexts[sec.key]?.label || sec.defaultLabel}
                            onChange={(e) => handleUpdateText(sec.key, 'label', e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Haupttitel</label>
                          <input 
                            type="text"
                            value={customTexts[sec.key]?.title || ''}
                            onChange={(e) => handleUpdateText(sec.key, 'title', e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Einleitungstext / Untertitel</label>
                        <textarea 
                          rows={2}
                          value={customTexts[sec.key]?.desc || ''}
                          onChange={(e) => handleUpdateText(sec.key, 'desc', e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Menü- / Sektionsbild URL</label>
                        <div className="flex gap-3 items-center">
                          <input 
                            type="text"
                            value={customMenuImages[sec.key] || ''}
                            onChange={(e) => handleUpdateMenuImage(sec.key, e.target.value)}
                            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                          />
                          <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0 bg-black">
                            <img src={customMenuImages[sec.key]} alt="Vorschau" className="w-full h-full object-cover" />
                          </div>
                        </div>
                      </div>

                      {sec.key === 'grossillusionsshow' && (
                        <div className="space-y-4 pt-4 border-t border-slate-800">
                          <h6 className="font-bold text-xs text-blue-400 uppercase">Detaillierte Show-Texte & Stichpunkte</h6>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Einleitender Absatz (Absatz 1)</label>
                            <textarea 
                              rows={2}
                              value={grossIllusionContent.para1}
                              onChange={(e) => setGrossIllusionContent({...grossIllusionContent, para1: e.target.value})}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Aufzählungs-Titel</label>
                            <input 
                              type="text"
                              value={grossIllusionContent.bulletTitle}
                              onChange={(e) => setGrossIllusionContent({...grossIllusionContent, bulletTitle: e.target.value})}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                            />
                          </div>
                          <div className="grid sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Stichpunkt 1</label>
                              <input 
                                type="text"
                                value={grossIllusionContent.bullet1}
                                onChange={(e) => setGrossIllusionContent({...grossIllusionContent, bullet1: e.target.value})}
                                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Stichpunkt 2</label>
                              <input 
                                type="text"
                                value={grossIllusionContent.bullet2}
                                onChange={(e) => setGrossIllusionContent({...grossIllusionContent, bullet2: e.target.value})}
                                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Stichpunkt 3</label>
                              <input 
                                type="text"
                                value={grossIllusionContent.bullet3}
                                onChange={(e) => setGrossIllusionContent({...grossIllusionContent, bullet3: e.target.value})}
                                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Abschließender Text (Absatz 2)</label>
                            <textarea 
                              rows={2}
                              value={grossIllusionContent.para2}
                              onChange={(e) => setGrossIllusionContent({...grossIllusionContent, para2: e.target.value})}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-4">
                  <button
                    onClick={handleSaveAllTexts}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-bold text-xs shadow-lg transition"
                  >
                    Alle Änderungen auf Website speichern
                  </button>
                </div>
              </div>
            ) : adminTab === 'bilder' ? (
              <div className="space-y-6 animate-fadeIn">
                <h4 className="font-cinzel text-lg font-bold text-blue-400">Medien & Bilder Bibliothek</h4>
                <p className="text-xs text-slate-400">Hier sehen Sie alle aktuell auf der Webseite eingebundenen Bilder und Grafiken.</p>
                
                <div className="grid sm:grid-cols-2 gap-4 max-h-[55vh] overflow-y-auto pr-2">
                  {[
                    { label: 'Logo', src: '/fabsmagic-logo-weihnachtsmuetze.png' },
                    { label: 'Startseite Hintergrund', src: customMenuImages.startseite || '/assets/aistudio/Bild_02.12.26_um_16.27_3f5d4d8b.jpeg' },
                    { label: 'Über FabsMagic Porträt', src: customMenuImages['ueber-mich'] || '/assets/aistudio/_ber_Mich_96ce5c5d.jpg' },
                    { label: 'Großillusionsshow 1', src: customMenuImages.grossillusionsshow || '/assets/aistudio/Gro_illusionsshow_1_24904569.jpg' },
                    { label: 'Großillusionsshow 2', src: '/assets/aistudio/Gro_illusionsshow_2_46f9b26c.jpg' },
                    { label: 'Jugendmeisterschaft', src: '/assets/aistudio/Jugendmeisterschaft_1_abed4aae.jpg' },
                    { label: 'MZvD Mitglied', src: '/assets/aistudio/Mitglied_im_MZvD_1_b8cde365.jpg' },
                  ].map((img, i) => (
                    <div key={i} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-4">
                      <div className="w-16 h-16 rounded-xl bg-black overflow-hidden shrink-0 border border-slate-700">
                        <img src={img.src} alt={img.label} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-xs text-slate-200 mb-1">{img.label}</div>
                        <div className="text-[10px] text-slate-400 truncate">{img.src}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : adminTab === 'programmeTab' ? (
              <div className="space-y-6 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-cinzel text-lg font-bold text-blue-400">Programme & Biografie bearbeiten</h4>
                    <p className="text-xs text-slate-400">Passen Sie hier alle Texte der Show-Programme sowie die Biografie von Fabian (FabsMagic) an.</p>
                  </div>
                  <button
                    onClick={handleSaveAllTexts}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-bold text-xs shadow-lg transition hover:scale-105 shrink-0"
                  >
                    Änderungen speichern
                  </button>
                </div>

                {saveSuccessMsg && (
                  <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/50 text-emerald-300 text-xs font-bold text-center animate-bounce">
                    {saveSuccessMsg}
                  </div>
                )}

                <div className="space-y-6 max-h-[55vh] overflow-y-auto pr-2">
                  <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                    <h5 className="font-bold text-sm text-blue-400 uppercase tracking-wide">Über Fabian (FabsMagic) – Biografie</h5>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Einleitung (Intro)</label>
                      <textarea 
                        rows={2}
                        value={bioContent.intro}
                        onChange={(e) => setBioContent({...bioContent, intro: e.target.value})}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Absatz 1 (Wie ist Fabian zum Zaubern gekommen?)</label>
                      <textarea 
                        rows={3}
                        value={bioContent.p1}
                        onChange={(e) => setBioContent({...bioContent, p1: e.target.value})}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Absatz 2 (Erster Auftritt & Leidenschaft)</label>
                      <textarea 
                        rows={3}
                        value={bioContent.p2}
                        onChange={(e) => setBioContent({...bioContent, p2: e.target.value})}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <h5 className="font-bold text-sm text-blue-400 uppercase tracking-wide pt-2">Show-Programme (Repertoire)</h5>
                  {programsList.map((prog, idx) => (
                    <div key={prog.id} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-blue-400">Programm #{idx + 1}</span>
                        <input 
                          type="text"
                          value={prog.category}
                          onChange={(e) => {
                            const updated = [...programsList];
                            updated[idx].category = e.target.value;
                            setProgramsList(updated);
                          }}
                          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1 text-[11px] text-blue-400 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Programm-Titel</label>
                        <input 
                          type="text"
                          value={prog.title}
                          onChange={(e) => {
                            const updated = [...programsList];
                            updated[idx].title = e.target.value;
                            setProgramsList(updated);
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Dauer / Spielzeit</label>
                        <input 
                          type="text"
                          value={prog.duration}
                          onChange={(e) => {
                            const updated = [...programsList];
                            updated[idx].duration = e.target.value;
                            setProgramsList(updated);
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-blue-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Beschreibung / Text</label>
                        <textarea 
                          rows={3}
                          value={prog.text}
                          onChange={(e) => {
                            const updated = [...programsList];
                            updated[idx].text = e.target.value;
                            setProgramsList(updated);
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-4">
                  <button
                    onClick={handleSaveAllTexts}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-bold text-xs shadow-lg transition"
                  >
                    Alle Änderungen auf Website speichern
                  </button>
                </div>
              </div>
            ) : adminTab === 'videosTab' ? (
              <div className="space-y-8 animate-fadeIn">
                <div className="space-y-4">
                  <h4 className="font-cinzel text-lg font-bold text-blue-400">Neues YouTube-Video hinzufügen</h4>
                  <form onSubmit={handleAddVideo} className="grid sm:grid-cols-2 gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Video-Titel</label>
                      <input 
                        type="text"
                        required
                        placeholder="z.B. FabsMagic Showreel"
                        value={newVideoTitle}
                        onChange={(e) => setNewVideoTitle(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">YouTube Video ID (z.B. UqPFrq-hhvo aus youtube.com/watch?v=UqPFrq-hhvo)</label>
                      <input 
                        type="text"
                        required
                        placeholder="z.B. UqPFrq-hhvo"
                        value={newVideoId}
                        onChange={(e) => setNewVideoId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Beschreibung</label>
                      <textarea 
                        rows={2}
                        placeholder="Kurze Beschreibung des Videos..."
                        value={newVideoDesc}
                        onChange={(e) => setNewVideoDesc(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2 pt-2">
                      <button
                        type="submit"
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-black font-bold text-xs shadow-lg transition"
                      >
                        Video hinzufügen
                      </button>
                    </div>
                  </form>
                </div>

                <div className="space-y-4">
                  <h4 className="font-cinzel text-lg font-bold text-blue-400">Vorhandene Videos verwalten</h4>
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                    {videosList.map((vid) => (
                      <div key={vid.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold text-sm text-slate-200">{vid.title}</div>
                          <div className="text-xs text-slate-400">YouTube ID: <span className="text-blue-400">{vid.youtubeId}</span></div>
                        </div>
                        <button
                          onClick={() => handleDeleteVideo(vid.id)}
                          className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 text-xs font-bold transition border border-red-500/30 shrink-0"
                        >
                          Löschen
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : adminTab === 'anfragen' ? (
              <div className="space-y-6 animate-fadeIn">
                <h4 className="font-cinzel text-lg font-bold text-blue-400">Eingegangene Kontaktanfragen</h4>
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                  {inquiriesList.length === 0 ? (
                    <p className="text-xs text-slate-400">Keine Anfragen vorhanden.</p>
                  ) : (
                    inquiriesList.map((inq) => (
                      <div key={inq.id} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold text-sm text-slate-100">{inq.name}</span>
                            <span className="text-xs text-slate-400 ml-2">({inq.email} • {inq.phone})</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] text-blue-400">{inq.createdAt}</span>
                            <button
                              onClick={() => handleDeleteInquiry(inq.id)}
                              className="px-3 py-1 rounded-lg bg-red-500/20 text-red-400 text-xs font-bold hover:bg-red-500/30 transition border border-red-500/30"
                            >
                              Löschen
                            </button>
                          </div>
                        </div>
                        <div className="text-xs text-slate-300 bg-slate-950 p-4 rounded-xl border border-slate-800">
                          <span className="font-semibold text-blue-400 block mb-1">Gewünschter Termin / Datum: {inq.date}</span>
                          <p className="whitespace-pre-wrap">{inq.message}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : adminTab === 'bewertungenTab' ? (
              <div className="space-y-8 animate-fadeIn">
                <div className="space-y-4">
                  <h4 className="font-cinzel text-lg font-bold text-blue-400">Neue Kundenbewertung hinzufügen</h4>
                  <form onSubmit={handleAddReview} className="grid sm:grid-cols-2 gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Name / Kunde *</label>
                      <input 
                        type="text"
                        required
                        placeholder="z. B. Familie Weber oder Firma XY"
                        value={newReviewAuthor}
                        onChange={(e) => setNewReviewAuthor(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Anlass / Veranstaltung</label>
                      <input 
                        type="text"
                        placeholder="z. B. Hochzeit, Firmenfeier, Geburtstag"
                        value={newReviewOccasion}
                        onChange={(e) => setNewReviewOccasion(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Sterne-Bewertung</label>
                      <select
                        value={newReviewRating}
                        onChange={(e) => setNewReviewRating(parseInt(e.target.value) || 5)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      >
                        <option value={5}>5 Sterne (Ausgezeichnet)</option>
                        <option value={4}>4 Sterne (Sehr gut)</option>
                        <option value={3}>3 Sterne (Gut)</option>
                        <option value={2}>2 Sterne</option>
                        <option value={1}>1 Stern</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Datum / Monat</label>
                      <input 
                        type="text"
                        placeholder="z. B. Nov 2026"
                        value={newReviewDate}
                        onChange={(e) => setNewReviewDate(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Bewertungstext / Zitat *</label>
                      <textarea 
                        rows={3}
                        required
                        placeholder="Rezension des Kunden eingeben..."
                        value={newReviewText}
                        onChange={(e) => setNewReviewText(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2 pt-2">
                      <button
                        type="submit"
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-black font-bold text-xs shadow-lg transition cursor-pointer"
                      >
                        Bewertung veröffentlichen
                      </button>
                    </div>
                  </form>
                </div>

                <div className="space-y-4">
                  <h4 className="font-cinzel text-lg font-bold text-blue-400">Bestehende Bewertungen ({reviewsList.length})</h4>
                  {reviewsList.length === 0 ? (
                    <p className="text-xs text-slate-400">Noch keine Bewertungen eingetragen.</p>
                  ) : (
                    <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                      {reviewsList.map((rev) => (
                        <div key={rev.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="font-bold text-sm text-slate-200">{rev.author} <span className="text-blue-400 font-normal text-xs">· {rev.occasion} · {rev.rating}/5 ★</span></div>
                            <p className="text-xs text-slate-300 italic">„{rev.text}“</p>
                            <div className="text-[10px] text-slate-500">{rev.date}</div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => setEditingReview({ ...rev })}
                              className="px-3 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 text-xs font-bold transition border border-blue-500/30"
                            >
                              Bearbeiten
                            </button>
                            <button
                              onClick={() => handleDeleteReview(rev.id)}
                              className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 text-xs font-bold transition border border-red-500/30"
                            >
                              Löschen
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-cinzel text-lg font-bold text-blue-400">SEO, Impressum &amp; Webseiten-Einstellungen</h4>
                    <p className="text-xs text-slate-400">Verwalten Sie Metadaten, Impressums-Anschrift und Menü-Optionen.</p>
                  </div>
                  <button
                    onClick={handleSaveSiteSettings}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-bold text-xs shadow-lg transition hover:scale-105 shrink-0"
                  >
                    Speichern
                  </button>
                </div>

                {saveSuccessMsg && (
                  <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/50 text-emerald-300 text-xs font-bold text-center animate-bounce">
                    {saveSuccessMsg}
                  </div>
                )}

                <div className="space-y-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800 max-h-[55vh] overflow-y-auto pr-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Website-Titel (Browser)</label>
                    <input 
                      type="text"
                      value={siteSettings.seoTitle}
                      onChange={(e) => setSiteSettings({...siteSettings, seoTitle: e.target.value})}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Meta-Beschreibung (SEO & Google)</label>
                    <textarea 
                      rows={3}
                      value={siteSettings.metaDescription}
                      onChange={(e) => setSiteSettings({...siteSettings, metaDescription: e.target.value})}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="pt-4 border-t border-slate-800 space-y-4">
                    <h5 className="font-bold text-xs text-blue-400 uppercase tracking-wide">Impressum-Pflichtangaben</h5>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Straße &amp; Hausnummer</label>
                        <input 
                          type="text"
                          placeholder="z. B. Musterstraße 12"
                          value={siteSettings.streetAddress || ''}
                          onChange={(e) => setSiteSettings({...siteSettings, streetAddress: e.target.value})}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">PLZ &amp; Ort</label>
                        <input 
                          type="text"
                          placeholder="z. B. 76133 Karlsruhe"
                          value={siteSettings.cityPostal || ''}
                          onChange={(e) => setSiteSettings({...siteSettings, cityPostal: e.target.value})}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Steuerhinweis / USt-IdNr.</label>
                      <input 
                        type="text"
                        placeholder="Kleinunternehmer gemäß § 19 UStG oder USt-IdNr."
                        value={siteSettings.taxNote || ''}
                        onChange={(e) => setSiteSettings({...siteSettings, taxNote: e.target.value})}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <input 
                      type="checkbox"
                      id="onlineStatus"
                      checked={siteSettings.onlineStatus}
                      onChange={(e) => setSiteSettings({...siteSettings, onlineStatus: e.target.checked})}
                      className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-blue-600 focus:ring-0"
                    />
                    <label htmlFor="onlineStatus" className="text-xs font-semibold text-slate-200">Webseite online & erreichbar</label>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <input 
                      type="checkbox"
                      id="showTermineMenu"
                      checked={siteSettings.showTermineMenu ?? true}
                      onChange={(e) => setSiteSettings({...siteSettings, showTermineMenu: e.target.checked})}
                      className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-blue-600 focus:ring-0"
                    />
                    <label htmlFor="showTermineMenu" className="text-xs font-semibold text-slate-200">Termine-Menü anzeigen (Google-Termin-Menü ein-/ausschalten)</label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Image Lightbox Modal with Arrow Navigation */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4 backdrop-blur-md"
          onClick={() => setSelectedImage(null)}
        >
          <button 
            onClick={() => setSelectedImage(null)}
            aria-label="Vollbild schließen"
            className="absolute top-6 right-6 z-20 p-3 rounded-full bg-slate-900/90 border border-white/15 text-blue-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>

          {/* Left Arrow */}
          <button
            onClick={handlePrevImage}
            aria-label="Vorheriges Bild"
            className="absolute left-4 sm:left-8 z-20 p-3.5 sm:p-4 rounded-full bg-slate-900/85 border border-white/15 text-blue-400 hover:bg-slate-800 hover:text-white transition cursor-pointer shadow-2xl backdrop-blur-md"
          >
            <ChevronRight className="h-6 w-6 rotate-180" />
          </button>

          {/* Right Arrow */}
          <button
            onClick={handleNextImage}
            aria-label="Nächstes Bild"
            className="absolute right-4 sm:right-8 z-20 p-3.5 sm:p-4 rounded-full bg-slate-900/85 border border-white/15 text-blue-400 hover:bg-slate-800 hover:text-white transition cursor-pointer shadow-2xl backdrop-blur-md"
          >
            <ChevronRight className="h-6 w-6" />
          </button>

          <motion.div
            key={selectedImage}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-[90vw] max-h-[85vh] flex flex-col items-center"
          >
            <img
              src={selectedImage}
              alt="Vollbildansicht Galerie"
              className="max-w-full max-h-[80vh] rounded-2xl border border-blue-400/30 object-contain shadow-2xl"
            />
            <div className="mt-3 text-xs text-slate-400 tracking-wider font-medium tabular-nums">
              Bild {lightboxIndex + 1} von {galleryImages.length}
            </div>
          </motion.div>
        </div>
      )}

      {/* Edit Termin Modal */}
      {editingTermin && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-md">
          <div className="w-full max-w-lg p-8 rounded-3xl bg-slate-950 border border-blue-500/40 shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
            <button 
              onClick={() => setEditingTermin(null)}
              className="absolute top-6 right-6 p-2 rounded-full bg-slate-900 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-cinzel text-xl font-bold text-white mb-2">Termin bearbeiten</h3>

            <form onSubmit={handleSaveEditTermin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Show-Titel</label>
                <input 
                  type="text"
                  required
                  value={editingTermin.title}
                  onChange={(e) => setEditingTermin({...editingTermin, title: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Datum</label>
                  <input 
                    type="text"
                    required
                    value={editingTermin.date}
                    onChange={(e) => setEditingTermin({...editingTermin, date: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Uhrzeit</label>
                  <input 
                    type="text"
                    value={editingTermin.time}
                    onChange={(e) => setEditingTermin({...editingTermin, time: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Ort / Halle</label>
                <input 
                  type="text"
                  value={editingTermin.location}
                  onChange={(e) => setEditingTermin({...editingTermin, location: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Status / Tickets</label>
                <select
                  value={editingTermin.status}
                  onChange={(e) => setEditingTermin({...editingTermin, status: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="Tickets verfügbar">Tickets verfügbar</option>
                  <option value="Wenige Tickets">Wenige Tickets</option>
                  <option value="Ausverkauft">Ausverkauft</option>
                  <option value="Freier Eintritt">Freier Eintritt</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Ticket-Link</label>
                <input 
                  type="url"
                  value={editingTermin.ticketUrl}
                  onChange={(e) => setEditingTermin({...editingTermin, ticketUrl: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Beschreibung</label>
                <textarea 
                  rows={3}
                  value={editingTermin.description}
                  onChange={(e) => setEditingTermin({...editingTermin, description: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTermin(null)}
                  className="flex-1 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs transition"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-black font-bold text-xs transition shadow-lg"
                >
                  Änderungen speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit Review Modal */}
      {editingReview && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-md">
          <div className="w-full max-w-lg p-8 rounded-3xl bg-slate-950 border border-blue-500/40 shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
            <button 
              onClick={() => setEditingReview(null)}
              className="absolute top-6 right-6 p-2 rounded-full bg-slate-900 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-cinzel text-xl font-bold text-white mb-2">Bewertung bearbeiten</h3>

            <form onSubmit={handleSaveEditReview} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Name / Kunde</label>
                <input 
                  type="text"
                  required
                  value={editingReview.author}
                  onChange={(e) => setEditingReview({...editingReview, author: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Anlass / Firma</label>
                  <input 
                    type="text"
                    value={editingReview.occasion}
                    onChange={(e) => setEditingReview({...editingReview, occasion: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Datum</label>
                  <input 
                    type="text"
                    value={editingReview.date}
                    onChange={(e) => setEditingReview({...editingReview, date: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Bewertung</label>
                <select
                  value={editingReview.rating}
                  onChange={(e) => setEditingReview({...editingReview, rating: parseInt(e.target.value) || 5})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value={5}>5 Sterne</option>
                  <option value={4}>4 Sterne</option>
                  <option value={3}>3 Sterne</option>
                  <option value={2}>2 Sterne</option>
                  <option value={1}>1 Stern</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Text</label>
                <textarea 
                  rows={3}
                  required
                  value={editingReview.text}
                  onChange={(e) => setEditingReview({...editingReview, text: e.target.value})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingReview(null)}
                  className="flex-1 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs transition"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-black font-bold text-xs transition shadow-lg"
                >
                  Änderungen speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DSGVO Cookie Banner */}
      {cookieConsent === 'unset' && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-slate-950/95 border-t border-blue-500/40 p-4 sm:p-6 backdrop-blur-xl shadow-2xl animate-fadeIn">
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-4 text-center lg:text-left">
            <div className="space-y-1">
              <h4 className="font-cinzel text-base font-bold text-white">Hinweis zu Cookies &amp; Datenschutz</h4>
              <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
                Diese Website verwendet technisch notwendige Speicherungen für die Grundfunktionen sowie optionale externe Medien (YouTube-Videos). Mit „Alle akzeptieren &amp; aktualisieren“ stimmen Sie auch dem Laden eingebetteter YouTube-Videos zu. Ihre Auswahl können Sie jederzeit im Footer unter „Cookie-Einstellungen“ ändern.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
              <button
                onClick={() => handleSaveCookieConsent('necessary')}
                className="px-5 py-3 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-xs shadow-lg transition cursor-pointer"
              >
                Nur notwendige akzeptieren
              </button>
              <button
                onClick={() => handleSaveCookieConsent('all')}
                className="px-6 py-3 rounded-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-black font-bold text-xs shadow-lg transition hover:scale-105 cursor-pointer"
              >
                Alle akzeptieren &amp; aktualisieren
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Elegantes Zauberstab-Easter-Egg im Zitat-Stil (nicht-blockierend) */}
      <div className="fixed inset-0 z-[100] pointer-events-none overflow-hidden" aria-hidden="true">
        <AnimatePresence>
          {magicEggActive && (
            <>
              {/* Sanfter Bühnen-Spotlight-Schimmer */}
              <motion.div
                key="magic-aurora-veil"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.75, 0.4, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 3.4, ease: 'easeInOut' }}
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, rgba(96, 165, 250, 0.12) 0%, rgba(147, 197, 253, 0.05) 40%, transparent 72%)',
                }}
              />
              {/* Feiner diagonaler Lichtschweif wie beim Zitat */}
              <motion.div
                key={`magic-sweep-${wandClickCount}`}
                initial={{ x: '-45%', opacity: 0 }}
                animate={{ x: '165%', opacity: [0, 0.55, 0] }}
                transition={{ duration: 1.65, ease: 'easeInOut' }}
                className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-blue-200/10 to-transparent skew-x-[-20deg]"
              />
            </>
          )}
        </AnimatePresence>

        {/* Feiner Champagner- & Eisblau-Sternenstaub / Schneeflocken über der Webseite */}
        <AnimatePresence>
          {magicSkyStars.map((star) =>
            star.isDot ? (
              <motion.span
                key={star.id}
                initial={{ opacity: 0, y: -20, x: 0, scale: 0.5 }}
                animate={{
                  opacity: [0, 0.95, 0.8, 0],
                  y: [0, window.innerHeight + 100],
                  x: [0, (Math.random() - 0.5) * 80],
                  scale: [0.6, 1.2, 0.8],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: star.duration, delay: star.delay, ease: 'easeInOut' }}
                style={{
                  position: 'absolute',
                  left: `${star.left}%`,
                  top: `${star.top}%`,
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  borderRadius: '9999px',
                  backgroundColor: star.color,
                  boxShadow: `0 0 12px rgba(255, 255, 255, 0.9)`,
                }}
              />
            ) : (
              <motion.span
                key={star.id}
                initial={{ opacity: 0, scale: 0.4, y: 10 }}
                animate={{
                  opacity: [0, 0.9, 0.5, 0],
                  scale: [0.5, 1.05, 0.6],
                  y: [10, -24],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: star.duration, delay: star.delay, ease: 'easeOut' }}
                style={{
                  position: 'absolute',
                  left: `${star.left}%`,
                  top: `${star.top}%`,
                  fontSize: `${star.size}px`,
                  lineHeight: 1,
                  color: star.color,
                  textShadow: `0 0 10px ${star.color}`,
                }}
              >
                ✦
              </motion.span>
            )
          )}
        </AnimatePresence>

        {/* Feine Lichtwelle & Funken direkt vom angeklickten Zauberstab */}
        {magicBursts.map((burst) => (
          <React.Fragment key={burst.id}>
            <motion.div
              initial={{ scale: 0.35, opacity: 0.7 }}
              animate={{ scale: 3.4, opacity: 0 }}
              transition={{ duration: 0.95, ease: 'easeOut' }}
              style={{
                position: 'fixed',
                left: burst.x - 20,
                top: burst.y - 20,
                width: 40,
                height: 40,
                borderRadius: '9999px',
                border: '1px solid rgba(147, 197, 253, 0.6)',
                boxShadow: '0 0 22px rgba(147, 197, 253, 0.3)',
              }}
            />
            {burst.particles.map((p) =>
              p.isDot ? (
                <motion.span
                  key={p.id}
                  initial={{ x: burst.x, y: burst.y, scale: 0.4, opacity: 0.95 }}
                  animate={{
                    x: burst.x + p.dx,
                    y: burst.y + p.dy,
                    scale: [0.4, p.scale, 0.2],
                    opacity: [0.95, 0.8, 0],
                  }}
                  transition={{ duration: p.duration, delay: p.delay, ease: 'easeOut' }}
                  style={{
                    position: 'fixed',
                    left: 0,
                    top: 0,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    borderRadius: '9999px',
                    backgroundColor: p.color,
                    boxShadow: `0 0 9px ${p.color}`,
                  }}
                />
              ) : (
                <motion.span
                  key={p.id}
                  initial={{
                    x: burst.x,
                    y: burst.y,
                    scale: 0.4,
                    opacity: 0.95,
                    rotate: 0,
                  }}
                  animate={{
                    x: burst.x + p.dx,
                    y: burst.y + p.dy,
                    scale: [0.4, p.scale, 0.25],
                    opacity: [0.95, 0.85, 0],
                    rotate: p.rotate,
                  }}
                  transition={{ duration: p.duration, delay: p.delay, ease: 'easeOut' }}
                  style={{
                    position: 'fixed',
                    left: 0,
                    top: 0,
                    fontSize: `${p.size}px`,
                    lineHeight: 1,
                    color: p.color,
                    textShadow: `0 0 10px ${p.color}`,
                  }}
                >
                  ✦
                </motion.span>
              )
            )}
          </React.Fragment>
        ))}

        {/* Elegante, zurückhaltende Botschaft im Stil des Startseiten-Zitats */}
        <AnimatePresence>
          {magicEggActive && (
            <motion.div
              key={`magic-egg-banner-${wandClickCount}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="fixed bottom-8 left-1/2 -translate-x-1/2 px-7 py-3 rounded-2xl bg-[#0b0f17]/88 border border-blue-400/25 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-md text-center"
            >
              <div className="flex items-center justify-center gap-2.5 mb-1.5">
                <span className="w-8 h-px bg-gradient-to-r from-transparent to-blue-400/70" />
                <span className="w-1 h-1 rotate-45 bg-blue-300/90" />
                <span className="w-8 h-px bg-gradient-to-l from-transparent to-blue-400/70" />
              </div>
              <p className="font-elegant italic text-base sm:text-lg text-slate-100 tracking-wide whitespace-nowrap">
                {wandClickCount === 1
                  ? '„Ein Augenblick wahrer Magie.“'
                  : wandClickCount === 2
                    ? '„Wo Staunen beginnt, entsteht Erinnerung.“'
                    : '„Die Kunst der Illusion liegt im Detail.“'}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Subtle Scroll-to-Top Button */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.9 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Nach oben scrollen"
            className={`fixed right-5 sm:right-7 z-40 w-10 h-10 rounded-full bg-[#0b101b]/85 hover:bg-slate-900 border border-blue-400/30 hover:border-blue-300/60 text-blue-400 hover:text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur-xl flex items-center justify-center transition-colors cursor-pointer ${
              cookieConsent === 'unset' ? 'bottom-28 sm:bottom-24' : 'bottom-6'
            }`}
          >
            <ChevronUp className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
