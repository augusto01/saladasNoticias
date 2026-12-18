import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Newspaper } from 'lucide-react';
import axios from 'axios';

import WeatherWidget from './WeatherWidget';
import Footer from './Layout/Footer/Footer';

// Importación de Headers específicos por municipio y medios
import HeaderSaladas from './Layout/Saladas/HeaderSaladas';
import HeaderCorrientes from './Layout/Corrientes/HeaderCorrientes';
import HeaderItuzaingo from './Layout/Ituzaingo/HeaderItuzaingo';
import HeaderSantaRosa from './Layout/SR/HeaderSantaRosa';
import HeaderSeguiTuCorrientes from './Layout/SeguiTuCorrientes/HeaderSeguiTuCorrientes';
import HeaderNorNoticias from './Layout/NorNoticias/HeaderNorNoticias';
import HeaderPrimiciasCorrientes from './Layout/PrimiciasCorrientes/HeaderPrimiciasCorrientes';
import HeaderLaPrimiciaNordeste from './Layout/LaPrimiciaNordeste/HeaderLaPrimiciaNordeste';
import HeaderRedMesopotamia from './Layout/RedMesopotamia/HeaderRedMesopotamia';
import HeaderEnterateCorrientes from './Layout/EnterateCorrientes/HeaderEnterateCorrientes';
import HeaderEstasAlDia from './Layout/EstasAlDia/HeaderEstasAlDia';
import HeaderSietePuntas from './Layout/SietePuntas/HeaderSietePuntas';
import HeaderAlDiaPorCtes from './Layout/AlDiaPorCtes/HeaderAlDiaPorCtes';
import HeaderElPortalDeItu from './Layout/ElPortalDeItu/HeaderElPortalDeItu';
import HeaderCorrientesNewsHoy from './Layout/CorrientesNewsHoy/HeaderCorrientesNewsHoy';
import HeaderLaRedCorrentina from './Layout/LaRedCorrentina/HeaderLaRedCorrentina';

import { configActual, municipios } from '../config/municipios';
import '../styles/NewsList.css';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;
const MUNICIPIO_ID = import.meta.env.VITE_MUNICIPIO || import.meta.env.VITE_MUNICIPIO_ID || configActual?.id || 'saladas';
const NEWS_PER_PAGE = 10;

const DEFAULT_PLACEHOLDER = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='800' height='500' viewBox='0 0 800 500' fill='%23f1f5f9'><rect width='100%' height='100%' fill='%23f1f5f9'/><path d='M360 210 L440 210 L440 290 L360 290 Z' fill='none' stroke='%2394a3b8' stroke-width='4'/><circle cx='385' cy='235' r='10' fill='%2394a3b8'/><path d='M365 280 L395 245 L415 265 L425 255 L435 280 Z' fill='%2394a3b8'/><text x='50%' y='340' font-family='sans-serif' font-size='20' font-weight='600' fill='%2364748b' text-anchor='middle'>Imagen no disponible</text></svg>";

function parseSafeDate(dateString) {
  if (!dateString) return new Date(0);
  const date = new Date(dateString);
  return isNaN(date.getTime()) ? new Date(0) : date;
}

function formatDate(dateString) {
  const date = parseSafeDate(dateString);
  if (date.getTime() === 0) return dateString || '';

  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date);
}

// Configurador de posición, formato y variante de color según el sitio
function getSiteWeatherLayout(clave) {
  const host = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";
  const id = `${clave} ${host}`;

  // 1. Barra superior horizontal (Siete Puntas, Corrientes News Hoy, Enterate Corrientes)
  if (id.includes('sietepuntas') || id.includes('corrientesnewshoy') || id.includes('enteratecorrientes')) {
    return { position: 'top-bar', format: 'banner', styleVariant: 'brand', reverseGrid: false };
  }

  // 2. Sidebar a la IZQUIERDA + Clima abajo (Primicias Ituzaingó, Santa Rosa Noticias, La Red Correntina, Nor Noticias)
  if (id.includes('primiciasituzaingo') || id.includes('santarosanoticias') || id.includes('laredcorrentina') || id.includes('nornoticias')) {
    return { position: 'sidebar-bottom', format: 'card', styleVariant: 'light', reverseGrid: true };
  }

  // 3. Encima de la noticia principal (Formato compacto) + Sidebar a la izquierda (Al Día por Ctes, Red Mesopotamia, La Primicia Nordeste)
  if (id.includes('aldiaporctes') || id.includes('redmesopotamia') || id.includes('laprimicianordeste')) {
    return { position: 'above-featured', format: 'compact', styleVariant: 'dark', reverseGrid: true };
  }

  // 4. Sidebar derecha, clima abajo del banner (La Voz de Santa Rosa, Seguí tu Corrientes)
  if (id.includes('lavozdesantarosa') || id.includes('seguitucorriente')) {
    return { position: 'sidebar-bottom', format: 'card', styleVariant: 'brand', reverseGrid: false };
  }

  // 5. Píldora divisoria entre la noticia destacada y la grilla secundaria (Enfoque Corrientes, Primicias Ya Corrientes, Estás al Día Ctes)
  if (id.includes('enfoque') || id.includes('primiciasyacorrientes') || id.includes('estasaldiactes')) {
    return { position: 'between-news', format: 'pill', styleVariant: 'light', reverseGrid: false };
  }

  // 6. Clásico sidebar derecho arriba con fondo claro y acento del sitio (El Portal de Itu, Saladas, etc.)
  return { position: 'sidebar-top', format: 'card', styleVariant: 'light', reverseGrid: false };
}

export default function NewsList({ tenant }) {
  const municipioClave = (tenant || MUNICIPIO_ID || configActual?.id || 'saladas').toLowerCase().trim();
  const infoMunicipio = municipios?.[municipioClave] || configActual || municipios?.saladas;
  const colores = infoMunicipio?.colores || { primary: '#cca010', secondary: '#a17917', accent: '#faf8f2', dark: '#1e293b' };

  const [newsSummary, setNewsSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todas");
  const [currentPage, setCurrentPage] = useState(1);

  const layoutConfig = getSiteWeatherLayout(municipioClave);

  useEffect(() => {
    const fetchNews = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await axios.get(`${BACKEND_URL}/noticias`, {
          params: { municipio: MUNICIPIO_ID }
        });

        const newsArray = response.data?.data || (Array.isArray(response.data) ? response.data : []);
        setNewsSummary(newsArray);
      } catch (err) {
        console.error('Error al cargar noticias de la API:', err);
        setError('No se pudieron obtener las noticias.');
      } finally {
        setLoading(false);
      }
    };

    if (MUNICIPIO_ID) {
      fetchNews();
    }
  }, []);

  // Volver a la página 1 si cambian los filtros o la búsqueda
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory]);

  useEffect(() => {
    const host = window.location.hostname.toLowerCase();
    let nombrePortal = infoMunicipio?.nombre;

    if (!nombrePortal) {
      if (host.includes('aldiaporctes')) nombrePortal = 'AL DÍA POR CTES';
      else if (host.includes('elportaldeitu')) nombrePortal = 'EL PORTAL DE ITU';
      else if (host.includes('corrientesnewshoy')) nombrePortal = 'CORRIENTES NEWS HOY';
      else if (host.includes('laredcorrentina')) nombrePortal = 'LA RED CORRENTINA';
      else if (host.includes('sietepuntas')) nombrePortal = 'SIETE PUNTAS NOTICIAS';
      else if (host.includes('enteratecorrientes')) nombrePortal = 'ENTERATE CORRIENTES';
      else if (host.includes('estasaldia')) nombrePortal = 'ESTÁS AL DÍA CTES';
      else if (host.includes('primiciascorrientes')) nombrePortal = 'PRIMICIAS CORRIENTES';
      else if (host.includes('nornoticias')) nombrePortal = 'NOR NOTICIAS YA';
      else if (host.includes('seguitucorriente')) nombrePortal = 'SEGUÍ TU CORRIENTES';
      else if (host.includes('redmesopotamia')) nombrePortal = 'RED MESOPOTAMIA AL DÍA';
      else if (host.includes('laprimicianordeste')) nombrePortal = 'LA PRIMICIA NORDESTE';
      else if (host.includes('lavozdesantarosa')) nombrePortal = 'LA VOZ DE SANTA ROSA';
      else if (host.includes('santarosanoticias')) nombrePortal = 'SANTA ROSA NOTICIAS';
      else if (host.includes('primiciasituzaingo')) nombrePortal = 'PRIMICIAS ITUZAINGÓ';
      else if (host.includes('enfoquecorrientes')) nombrePortal = 'ENFOQUE CORRIENTES';
      else nombrePortal = 'Noticias de la Región';
    }

    document.title = `${nombrePortal} | Las noticias al instante`;
  }, [municipioClave, infoMunicipio]);

  const dynamicCategories = [
    "Todas",
    ...Array.from(
      new Set(
        newsSummary
          .map((item) => item.categoria || item.category)
          .filter(Boolean)
          .map((cat) => cat.trim().toUpperCase())
      )
    ),
  ];

  const tags = Array.from(
    new Set(
      newsSummary.flatMap((item) => item.tags || item.etiquetas || [])
    )
  ).filter(Boolean).slice(0, 6);

  const filteredNews = newsSummary.filter((item) => {
    const cat = item.categoria || item.category || "";
    const matchesCategory =
      selectedCategory === "Todas" ||
      cat.toUpperCase() === selectedCategory.toUpperCase() ||
      (item.tags && item.tags.some(t => t.toUpperCase() === selectedCategory.toUpperCase()));

    const title = item.titulo || item.title || "";
    const summary = item.subtitulo || item.summary || item.resumen || "";
    const matchesSearch =
      title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      summary.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  const sortedNews = [...filteredNews].sort((a, b) => {
    const timeA = parseSafeDate(a.fechaPublicacion || a.createdAt || a.date).getTime();
    const timeB = parseSafeDate(b.fechaPublicacion || b.createdAt || b.date).getTime();
    return timeB - timeA;
  });

  // Paginación (solo si supera las 10 noticias)
  const totalPages = Math.ceil(sortedNews.length / NEWS_PER_PAGE);
  const startIndex = (currentPage - 1) * NEWS_PER_PAGE;
  const paginatedNews = sortedNews.slice(startIndex, startIndex + NEWS_PER_PAGE);

  const hasNews = sortedNews.length > 0;
  const mainNews = paginatedNews.length > 0 ? paginatedNews[0] : null;
  const secondaryNews = paginatedNews.length > 1 ? paginatedNews.slice(1) : [];

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderHeader = () => {
    const headerProps = {
      configActual,
      searchTerm,
      setSearchTerm,
      onSearch: setSearchTerm,
      selectedCategory,
      setSelectedCategory,
      dynamicCategories,
      tags,
      noticias: newsSummary,
      tenant: municipioClave
    };

    switch (municipioClave) {
      case 'saladas': return <HeaderSaladas {...headerProps} />;
      case 'corrientes': return <HeaderCorrientes {...headerProps} />;
      case 'ituzaingo': return <HeaderItuzaingo {...headerProps} />;
      case 'santarosa':
      case 'santa-rosa':
      case 'santa_rosa': return <HeaderSantaRosa {...headerProps} />;
      case 'seguitucorrientes':
      case 'segui-tu-corrientes':
      case 'segui_tu_corrientes': return <HeaderSeguiTuCorrientes {...headerProps} />;
      case 'nornoticiasya':
      case 'nor-noticias':
      case 'nor_noticias': return <HeaderNorNoticias {...headerProps} />;
      case 'primiciascorrientes':
      case 'primicias-corrientes':
      case 'primicias_corrientes': return <HeaderPrimiciasCorrientes {...headerProps} />;
      case 'laprimicianordeste':
      case 'la-primicia-nordeste':
      case 'la_primicia_nordeste': return <HeaderLaPrimiciaNordeste {...headerProps} />;
      case 'redmesopotamialdia':
      case 'red-mesopotamia':
      case 'red_mesopotamia': return <HeaderRedMesopotamia {...headerProps} />;
      case 'enteratecorrientes':
      case 'enterate-corrientes':
      case 'enterate_corrientes': return <HeaderEnterateCorrientes {...headerProps} />;
      case 'estasaldiactes':
      case 'estas-al-dia-ctes':
      case 'estas_al_dia_ctes': return <HeaderEstasAlDia {...headerProps} />;
      case 'sietepuntasnoticias':
      case 'siete-puntas':
      case 'siete_puntas':
      case 'sietepuntas': return <HeaderSietePuntas {...headerProps} />;
      case 'aldiaporctes':
      case 'al-dia-por-ctes':
      case 'al_dia_por_ctes':
      case 'aldiacorrientes': return <HeaderAlDiaPorCtes {...headerProps} />;
      case 'elportaldeitu':
      case 'el-portal-de-itu':
      case 'el_portal_de_itu': return <HeaderElPortalDeItu {...headerProps} />;
      case 'corrientesnewshoy':
      case 'corrientes-news-hoy':
      case 'corrientes_news_hoy':
      case 'corrientesnews': return <HeaderCorrientesNewsHoy {...headerProps} />;
      case 'laredcorrentina':
      case 'la-red-correntina':
      case 'la_red_correntina':
      case 'redcorrentina': return <HeaderLaRedCorrentina {...headerProps} />;
      default: return <HeaderSaladas {...headerProps} />;
    }
  };

  const weatherBlock = (
    <div className="sidebar-widget">
      <WeatherWidget
        tenant={municipioClave}
        layout={layoutConfig.format}
        styleVariant={layoutConfig.styleVariant}
      />
    </div>
  );

  // Misma ruta (/300x300bannerweb.gif), pero sin clases "ad-*" ni alt "Publicidad"
  const institutionalBlock = (
    <div className="sidebar-widget inst-widget">
      <a
        href="https://www.corrientes.gob.ar"
        target="_blank"
        rel="noopener noreferrer"
        className="inst-card-link"
      >
        <img
          src="/ctes-info.gif"
          alt="Gobierno de Corrientes - Siempre cerca"
          className="inst-card-img"
        />
      </a>
    </div>
  );

  return (
    <div className="news-list-container">
      {/* HEADER FULL WIDTH */}
      {renderHeader()}

      <div
        className="news-container"
        style={{
          '--color-primary': colores.primary,
          '--color-secondary': colores.secondary,
          '--color-accent': colores.accent,
          '--color-dark': colores.dark || '#1e293b'
        }}
      >
        {/* OPCIÓN 1: CLIMA COMO BARRA SUPERIOR HORIZONTAL */}
        {layoutConfig.position === 'top-bar' && (
          <div style={{ marginBottom: '24px' }}>
            <WeatherWidget
              tenant={municipioClave}
              layout="banner"
              styleVariant={layoutConfig.styleVariant}
            />
          </div>
        )}

        {/* CONTENIDO PRINCIPAL */}
        <div
          className="news-grid"
          style={
            layoutConfig.reverseGrid
              ? { display: 'flex', flexDirection: 'row-reverse', gap: '30px', alignItems: 'flex-start' }
              : undefined
          }
        >
          <section
            className="news-main-column"
            style={layoutConfig.reverseGrid ? { flex: 1, minWidth: 0 } : undefined}
          >
            {/* OPCIÓN 2: CLIMA COMPACTO JUSTO ENCIMA DE LA NOTICIA PRINCIPAL */}
            {layoutConfig.position === 'above-featured' && (
              <div style={{ marginBottom: '20px' }}>
                <WeatherWidget
                  tenant={municipioClave}
                  layout="compact"
                  styleVariant={layoutConfig.styleVariant}
                />
              </div>
            )}

            {loading ? (
              <div className="text-center my-5 py-5">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Cargando noticias...</span>
                </div>
                <p className="mt-3 text-muted">Cargando noticias en tiempo real...</p>
              </div>
            ) : !hasNews ? (
              <div className="no-news-found card p-5 text-center my-4 border-0 shadow-sm">
                <Newspaper size={48} className="mx-auto text-muted mb-3" />
                <h3>Aún no hay noticias en {infoMunicipio?.nombre || configActual?.nombre || 'la localidad'}</h3>
                <p className="text-muted mb-0">
                  No se encontraron publicaciones con los filtros o búsquedas seleccionadas.
                </p>
              </div>
            ) : (
              <>
                {/* NOTICIA DESTACADA */}
                {mainNews && (
                  <Link to={`/noticias/${mainNews._id || mainNews.id}`} className="featured-news-card">
                    <div className="featured-img-wrapper">
                      <img
                        src={mainNews.imagenPrincipal || DEFAULT_PLACEHOLDER}
                        alt={mainNews.titulo || mainNews.title}
                        className="featured-img"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = DEFAULT_PLACEHOLDER;
                        }}
                      />
                      <span className="news-badge">{mainNews.categoria || mainNews.category}</span>
                    </div>
                    <div className="featured-content">
                      <span className="news-date">{formatDate(mainNews.fechaPublicacion || mainNews.createdAt || mainNews.date)}</span>
                      <h2 className="featured-title">{mainNews.titulo || mainNews.title}</h2>
                      <p className="featured-summary">{mainNews.subtitulo || mainNews.summary || mainNews.resumen}</p>
                    </div>
                  </Link>
                )}

                {/* OPCIÓN 5: PÍLDORA DIVISORIA ENTRE NOTICIA DESTACADA Y GRILLA SECUNDARIA */}
                {layoutConfig.position === 'between-news' && (
                  <WeatherWidget
                    tenant={municipioClave}
                    layout="pill"
                    styleVariant={layoutConfig.styleVariant}
                  />
                )}

                {/* GRILLA SECUNDARIA */}
                {secondaryNews.length > 0 && (
                  <div className="secondary-news-grid">
                    {secondaryNews.map((item, index) => {
                      const itemId = item._id || item.id || index;
                      return (
                        <Link
                          to={`/noticias/${itemId}`}
                          key={itemId}
                          className="secondary-news-card"
                        >
                          <div className="secondary-img-wrapper">
                            <img
                              src={item.imagenPrincipal || DEFAULT_PLACEHOLDER}
                              alt={item.titulo || item.title}
                              className="secondary-img"
                              onError={(e) => {
                                e.target.onerror = null;
                                e.target.src = DEFAULT_PLACEHOLDER;
                              }}
                            />
                            <span className="news-badge-sm">{item.categoria || item.category}</span>
                          </div>
                          <div className="secondary-content">
                            <span className="news-date">{formatDate(item.fechaPublicacion || item.createdAt || item.date)}</span>
                            <h3 className="secondary-title">{item.titulo || item.title}</h3>
                            <p className="secondary-summary">{item.subtitulo || item.summary || item.resumen}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* PAGINACIÓN */}
                {totalPages > 1 && (
                  <nav className="news-pagination" aria-label="Paginación de noticias">
                    <button
                      type="button"
                      className="pagination-btn"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                    >
                      Anterior
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        type="button"
                        className={`pagination-btn ${currentPage === page ? 'active' : ''}`}
                        onClick={() => handlePageChange(page)}
                      >
                        {page}
                      </button>
                    ))}

                    <button
                      type="button"
                      className="pagination-btn"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages}
                    >
                      Siguiente
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>

          {/* SIDEBAR (Derecho o Izquierdo según reverseGrid) */}
          <aside
            className="news-sidebar"
            style={layoutConfig.reverseGrid ? { width: '320px', flexShrink: 0 } : undefined}
          >
            {layoutConfig.position === 'sidebar-top' && (
              <>
                {weatherBlock}
                {institutionalBlock}
              </>
            )}

            {layoutConfig.position === 'sidebar-bottom' && (
              <>
                {institutionalBlock}
                {weatherBlock}
              </>
            )}

            {(layoutConfig.position === 'top-bar' || layoutConfig.position === 'above-featured' || layoutConfig.position === 'between-news') && (
              <>
                {institutionalBlock}
              </>
            )}
          </aside>
        </div>
      </div>

      {/* FOOTER FULL WIDTH CON BANNER INSTITUCIONAL Y DATOS DEL PORTAL */}
      <Footer tenantInfo={infoMunicipio} />
    </div>
  );
}