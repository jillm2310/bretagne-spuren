import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, Marker } from "react-leaflet";
import L from "leaflet";
import "./App.css";

function Lightbox({ image, onClose }) {
  if (!image) return null;

  return (
    <div className="lightbox" onClick={onClose}>
      <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
        <button className="lightbox-close" onClick={onClose}>
          ✕
        </button>
        <img
          src={image.src}
          alt={image.caption || ""}
          className="lightbox-image"
        />
        {image.caption && (
          <div className="lightbox-caption">{image.caption}</div>
        )}
      </div>
    </div>
  );
}

function Sidebar({ route, onClose, onImageClick }) {
  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h2>{route.title}</h2>
        <button className="close-btn" onClick={onClose}>
          ✕
        </button>
      </div>

      {route.description && <p className="sidebar-text">{route.description}</p>}

      {route.media?.length > 0 && (
        <div className="gallery-grid">
          {route.media.map((m) => {
            if (m.type === "image") {
              return (
                <button
                  key={m.src}
                  className="gallery-item"
                  onClick={() => onImageClick(m)}
                >
                  <img
                    src={m.src}
                    alt={m.caption || ""}
                    loading="lazy"
                    decoding="async"
                  />
                  {m.caption && (
                    <div className="gallery-caption">{m.caption}</div>
                  )}
                </button>
              );
            }

            if (m.type === "audio") {
              return (
                <div key={m.src} className="audio-card">
                  {m.caption && (
                    <div className="audio-caption">{m.caption}</div>
                  )}
                  <audio controls src={m.src} style={{ width: "100%" }} />
                </div>
              );
            }

            return null;
          })}
        </div>
      )}
    </div>
  );
}

const routeColors = ["#f3efe3", "#cfe3f2", "#6fb0e4", "#2c83c6", "#0f3f73"];

function getRouteColor(id) {
  return routeColors[(Number(id) - 1) % routeColors.length];
}

function createMarkerIcon(iconFile, color) {
  return L.divIcon({
    className: "",
    html: `
      <div style="
        width: 40px;
        height: 40px;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="
          width: 32px;
          height: 32px;
          background: ${color};
          -webkit-mask: url('/icons/${iconFile}') no-repeat center;
          -webkit-mask-size: contain;
          mask: url('/icons/${iconFile}') no-repeat center;
          mask-size: contain;
          filter: drop-shadow(0 4px 10px rgba(0,0,0,0.18));
        "></div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [17, 55],
  });
}

export default function App() {
  const [routesMeta, setRoutesMeta] = useState([]);
  const [geojsonById, setGeojsonById] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [introOffset, setIntroOffset] = useState(0);
  const [showIntro, setShowIntro] = useState(true);
  const [lightboxImage, setLightboxImage] = useState(null);

  const mapRef = useRef(null);

  useEffect(() => {
    if (!showIntro) return;

    const onScroll = () => {
      setIntroOffset(window.scrollY * 0.18);
    };

    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, [showIntro]);

  useEffect(() => {
    fetch("/data/routes.json")
      .then((r) => r.json())
      .then(async (meta) => {
        setRoutesMeta(meta);

        const entries = await Promise.all(
          meta.map(async (route) => {
            try {
              const gj = await fetch(route.geojson).then((x) => x.json());
              return [route.id, gj];
            } catch (e) {
              console.error("Fehler beim Laden:", route.geojson, e);
              return [route.id, null];
            }
          }),
        );

        setGeojsonById(Object.fromEntries(entries));
      });
  }, []);

  const selectedRoute = useMemo(
    () => routesMeta.find((r) => r.id === selectedId) || null,
    [routesMeta, selectedId],
  );

  const markers = useMemo(() => {
    const rawMarkers = routesMeta
      .map((route) => {
        const gj = geojsonById[route.id];
        if (!gj) return null;

        const bounds = L.geoJSON(gj).getBounds();
        if (!bounds.isValid()) return null;

        const center = bounds.getCenter();

        return {
          id: route.id,
          title: route.title,
          position: [center.lat, center.lng],
          icon: route.icon,
        };
      })
      .filter(Boolean);

    const adjusted = rawMarkers.map((marker, index) => {
      let [lat, lng] = marker.position;

      rawMarkers.forEach((other, otherIndex) => {
        if (index === otherIndex) return;

        const latDiff = Math.abs(lat - other.position[0]);
        const lngDiff = Math.abs(lng - other.position[1]);

        if (latDiff < 0.01 && lngDiff < 0.01) {
          const angle = index * 1.4;
          lat += Math.sin(angle) * 0.006;
          lng += Math.cos(angle) * 0.006;
        }
      });

      return {
        ...marker,
        position: [lat, lng],
      };
    });

    return adjusted;
  }, [routesMeta, geojsonById]);

  if (showIntro) {
    return (
      <div className="intro-screen">
        <section className="intro-top">
          <div className="container">
            <div className="intro-topbar">
              <div className="intro-top-left">Bretagne / Küstenrouten</div>
              <button
                className="intro-top-button"
                onClick={() => setShowIntro(false)}
              >
                Zur Karte
              </button>
            </div>

            <div className="intro-grid">
              <div className="intro-text-block">
                <h1 className="intro-title">
                  BRETAGNE-
                  <br />
                  SPUREN
                </h1>

                <h2 className="intro-subtitle">
                  Kunst, Kultur und Algorithmus
                </h2>

                <p className="intro-text">
                  Dieses Projekt folgt Spuren entlang der nordbretonischen
                  Küste. Fünf Wanderungen zeichnen Linien durch Landschaft,
                  Klippen und Wege am Meer. Jede Route hinterlässt Fragmente,
                  Fotografien und kartografische Linien. Die Karte verbindet
                  diese Eindrücke zu einer Sammlung von Momenten zwischen
                  Bewegung und Ort.
                </p>
              </div>

              <div className="intro-image-block">
                <div className="intro-image-wrap">
                  <img
                    src="/assets/images/intro.jpg"
                    alt="Bretagne"
                    className="intro-image-large"
                    style={{ transform: "translateY(" + introOffset + "px)" }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="intro-bottom">
          <div className="container intro-bottom-container">
            <div className="intro-bottom-background">ROUTEN</div>

            <div className="intro-bottom-inner">
              <div className="intro-bottom-image">
                <img
                  src="/assets/images/intro2.jpg"
                  alt="Bretagne"
                  className="intro-bottom-small-image"
                />
              </div>

              <div className="intro-bottom-content">
                <h2 className="intro-bottom-title">Über das Projekt</h2>

                <p className="intro-bottom-text">
                  Dieses Projekt untersucht die nordbretonische Küste als Raum
                  von Bewegung, Erinnerung und Wahrnehmung. Fünf Wanderungen
                  entlang der Küstenlinien bilden den Ausgangspunkt einer
                  Sammlung aus kartografischen Spuren und Fotografien. Aus
                  diesen Fragmenten entsteht eine visuelle und räumliche
                  Erzählung, die Landschaft nicht nur dokumentiert, sondern auch
                  als Prozess erfahrbar macht.
                </p>

                <p className="intro-bottom-text">
                  Die Routen sind dabei mehr als nur bloße Wege auf einer Karte.
                  Sie markieren individuelle Bewegungen durch eine Landschaft,
                  die sich ständig verändert. Durch Gezeiten, Wetter, Licht und
                  Perspektive. Jede Wanderung hinterlässt eine Spur, die
                  gleichzeitig geografisch präzise und subjektiv geprägt ist.
                </p>

                <p className="intro-bottom-text">
                  Die digitale Karte verbindet diese Spuren mit fotografischen
                  Momentaufnahmen der Orte. Dadurch entsteht ein Netzwerk aus
                  Beobachtungen, das sich zwischen Dokumentation und
                  Interpretation bewegt. Die Karte wird so zu einem Archiv von
                  Erfahrungen entlang der Küste.
                </p>

                <p className="intro-bottom-text">
                  Im Zentrum des Projekts steht die Frage, wie sich Landschaft
                  durch Bewegung erschließt. Die Wanderungen sind dabei nicht
                  nur die Wege im physischen Raum, sondern auch ein Mittel, um
                  Orte, Wahrnehmung und Erinnerung miteinander zu verbinden.
                </p>
              </div>
            </div>

            <div className="intro-author">Ein Projekt von Jill Möller</div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="app">
      <MapContainer
        whenCreated={(map) => (mapRef.current = map)}
        center={[48.76, -3.2]}
        zoom={11}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution="© OpenStreetMap contributors © CARTO"
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />

        {routesMeta.map((route) => {
          const gj = geojsonById[route.id];
          if (!gj) return null;

          const color = getRouteColor(route.id);

          return (
            <GeoJSON
              key={route.id}
              data={gj}
              style={{
                color,
                weight: selectedId === route.id ? 7 : 5,
                opacity: selectedId === route.id ? 1 : 0.78,
                lineCap: "round",
                lineJoin: "round",
              }}
              eventHandlers={{
                click: (e) => {
                  e.originalEvent?.stopPropagation?.();
                  setSelectedId(route.id);

                  const map = mapRef.current;
                  if (map) {
                    const b = L.geoJSON(gj).getBounds();
                    map.fitBounds(b, { padding: [40, 40], maxZoom: 14 });
                  }
                },
              }}
            />
          );
        })}

        {markers.map((m) => (
          <Marker
            key={m.id}
            position={m.position}
            icon={createMarkerIcon(m.icon, getRouteColor(m.id))}
            eventHandlers={{
              click: (e) => {
                e.originalEvent?.stopPropagation?.();
                setSelectedId(m.id);

                const route = geojsonById[m.id];
                const map = mapRef.current;
                if (map && route) {
                  const b = L.geoJSON(route).getBounds();
                  map.fitBounds(b, { padding: [40, 40], maxZoom: 14 });
                }
              },
            }}
          />
        ))}
      </MapContainer>

      {selectedRoute && (
        <Sidebar
          route={selectedRoute}
          onClose={() => setSelectedId(null)}
          onImageClick={setLightboxImage}
        />
      )}

      {lightboxImage && (
        <Lightbox
          image={lightboxImage}
          onClose={() => setLightboxImage(null)}
        />
      )}
    </div>
  );
}
