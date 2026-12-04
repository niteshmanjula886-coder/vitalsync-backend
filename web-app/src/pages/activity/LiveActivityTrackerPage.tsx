import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CheckCircle2,
  LocateFixed,
  Pause,
  Play,
  Search,
  Square,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  TextInput,
  useToast,
} from '../../components/ui';
import { activityService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import { extractApiError } from '../../utils/helpers';

interface Coord {
  lat: number;
  lng: number;
}

function haversineKm(a: Coord, b: Coord): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LiveActivityTrackerPage() {
  const { type = 'walking' } = useParams();
  const [searchParams] = useSearchParams();
  const goalType = searchParams.get('goalType') === 'distance' ? 'distance' : 'time';
  const goalValue = Number(searchParams.get('goalValue') || '30');

  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const normActivity = ['walking', 'running', 'cycling'].includes(type.toLowerCase())
    ? type.toLowerCase()
    : 'walking';

  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const destMarkerRef = useRef<L.CircleMarker | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [isTracking, setIsTracking] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0);
  const [gpsStatus, setGpsStatus] = useState<'searching' | 'fixed' | 'unavailable'>('searching');
  const [currentCoord, setCurrentCoord] = useState<Coord>({ lat: 13.0827, lng: 80.2707 });
  const [saving, setSaving] = useState(false);

  // Nominatim Destination search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [destLabel, setDestLabel] = useState<string | null>(null);

  // Initialize Leaflet OSM Map cleanly
  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;

    const map = L.map(mapDivRef.current, {
      center: [currentCoord.lat, currentCoord.lng],
      zoom: 15,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const routeLine = L.polyline([], {
      color: '#0F766E',
      weight: 5,
      opacity: 0.9,
    }).addTo(map);

    const marker = L.circleMarker([currentCoord.lat, currentCoord.lng], {
      radius: 8,
      fillColor: '#0F766E',
      color: '#FFFFFF',
      weight: 3,
      fillOpacity: 1,
    }).addTo(map);

    mapRef.current = map;
    polylineRef.current = routeLine;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      polylineRef.current = null;
      markerRef.current = null;
      destMarkerRef.current = null;
    };
  }, []);

  // Elapsed timer
  useEffect(() => {
    if (!isTracking) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isTracking]);

  // Live Browser Geolocation Watch
  useEffect(() => {
    if (!isTracking || typeof navigator === 'undefined' || !navigator.geolocation) {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGpsStatus('unavailable');
      }
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next: Coord = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsStatus('fixed');
        setCurrentCoord((prev) => {
          const stepKm = haversineKm(prev, next);
          if (stepKm > 0.004 && stepKm < 0.5) {
            setDistanceKm((d) => Number((d + stepKm).toFixed(3)));
          }
          return next;
        });

        markerRef.current?.setLatLng([next.lat, next.lng]);
        polylineRef.current?.addLatLng([next.lat, next.lng]);
        mapRef.current?.setView([next.lat, next.lng]);
      },
      () => {
        setGpsStatus('unavailable');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [isTracking]);

  const handleRecenter = () => {
    mapRef.current?.setView([currentCoord.lat, currentCoord.lng], 16);
  };

  const handleSearchPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchingPlace(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          searchQuery.trim()
        )}`
      );
      const list = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
      if (!list || list.length === 0) {
        showToast({ title: 'No matching OpenStreetMap location found', tone: 'warning' });
        return;
      }
      const first = list[0];
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      if (destMarkerRef.current) {
        destMarkerRef.current.setLatLng([lat, lng]);
      } else if (mapRef.current) {
        destMarkerRef.current = L.circleMarker([lat, lng], {
          radius: 8,
          fillColor: '#E11D48',
          color: '#FFFFFF',
          weight: 2,
          fillOpacity: 0.9,
        }).addTo(mapRef.current);
      }
      setDestLabel(first.display_name);
      mapRef.current?.setView([lat, lng], 15);
    } catch {
      showToast({ title: 'OpenStreetMap search request failed', tone: 'error' });
    } finally {
      setSearchingPlace(false);
    }
  };

  const handleFinishAndSave = async () => {
    if (!user?.email) return;
    const duration = Math.max(10, elapsedSec);
    const weightKg = user.weight && user.weight > 0 ? user.weight : 70;
    const met = normActivity === 'running' ? 8.8 : normActivity === 'cycling' ? 7.2 : 3.8;
    const calories = Math.max(1, Math.round(met * weightKg * (duration / 3600)));
    const paceStr =
      distanceKm > 0.02
        ? `${Math.floor(duration / 60 / distanceKm)}:${String(
            Math.round(((duration / 60 / distanceKm) % 1) * 60)
          ).padStart(2, '0')} /km`
        : '--';
    const steps =
      normActivity === 'cycling'
        ? 0
        : Math.round(distanceKm * (normActivity === 'running' ? 1150 : 1320));

    setSaving(true);
    try {
      const uuid =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ws-${Date.now()}`;
      const res = await activityService.recordSession({
        email: user.email,
        session_uuid: uuid,
        activity_type: normActivity,
        duration_seconds: duration,
        target_type: goalType,
        target_value: goalValue,
        distance_km: Number(distanceKm.toFixed(2)),
        calories_burned: calories,
        avg_pace: paceStr,
        steps,
        tracking_source: gpsStatus === 'fixed' ? 'gps' : 'browser_timer',
      });
      if (res.data.success) {
        showToast({ title: 'Outdoor session saved to history!', tone: 'success' });
        navigate('/activity/history');
      } else {
        showToast({ title: res.data.message || 'Could not save session', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Save session failed'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const paceDisplay =
    distanceKm > 0.02
      ? `${Math.floor(elapsedSec / 60 / distanceKm)}:${String(
          Math.round(((elapsedSec / 60 / distanceKm) % 1) * 60)
        ).padStart(2, '0')} /km`
      : '--:-- /km';
  const liveWeight = user?.weight && user.weight > 0 ? user.weight : 70;
  const liveMet = normActivity === 'running' ? 8.8 : normActivity === 'cycling' ? 7.2 : 3.8;
  const estCalories = Math.round(liveMet * liveWeight * (elapsedSec / 3600));

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Live ${normActivity.charAt(0).toUpperCase() + normActivity.slice(1)} Tracker`}
        subtitle={`Goal: ${goalValue} ${goalType === 'time' ? 'minutes' : 'km'} • Real-time OpenStreetMap`}
        onBack={() => navigate('/activity/start')}
        actions={
          <Badge
            tone={
              gpsStatus === 'fixed'
                ? 'optimal'
                : gpsStatus === 'searching'
                  ? 'warning'
                  : 'neutral'
            }
          >
            {gpsStatus === 'fixed'
              ? 'GPS Signal Locked'
              : gpsStatus === 'searching'
                ? 'Acquiring GPS...'
                : 'GPS Unavailable (Timer Active)'}
          </Badge>
        }
      />

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="text-center">
          <p className="text-xs text-[var(--vs-text-muted)]">Elapsed Time</p>
          <p className="text-2xl font-extrabold tabular-nums mt-1">{formatDuration(elapsedSec)}</p>
        </Card>
        <Card className="text-center">
          <p className="text-xs text-[var(--vs-text-muted)]">Distance</p>
          <p className="text-2xl font-extrabold tabular-nums mt-1">{distanceKm.toFixed(2)} km</p>
        </Card>
        <Card className="text-center">
          <p className="text-xs text-[var(--vs-text-muted)]">Avg Pace</p>
          <p className="text-2xl font-extrabold tabular-nums mt-1">{paceDisplay}</p>
        </Card>
        <Card className="text-center">
          <p className="text-xs text-[var(--vs-text-muted)]">Est. Calories</p>
          <p className="text-2xl font-extrabold tabular-nums mt-1">{estCalories} kcal</p>
        </Card>
      </div>

      {/* OSM Destination Search + Map */}
      <Card className="space-y-3">
        <form onSubmit={handleSearchPlace} className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[220px]">
            <TextInput
              label="Search OpenStreetMap Route Pin"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search park, track, trail, or landmark..."
            />
          </div>
          <Button type="submit" variant="secondary" leftIcon={<Search className="w-4 h-4" />} loading={searchingPlace}>
            Pin Place
          </Button>
          <Button type="button" variant="outline" leftIcon={<LocateFixed className="w-4 h-4" />} onClick={handleRecenter}>
            Center
          </Button>
        </form>

        {destLabel && (
          <p className="text-xs text-[var(--vs-text-secondary)]">
            Pinned Destination: <span className="font-semibold">{destLabel}</span>
          </p>
        )}

        <div
          ref={mapDivRef}
          className="w-full h-[380px] rounded-2xl overflow-hidden border border-[var(--vs-border)] z-0"
        />
      </Card>

      {/* Tracker Controls */}
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={isTracking ? 'secondary' : 'primary'}
            leftIcon={isTracking ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            onClick={() => setIsTracking((p) => !p)}
          >
            {isTracking ? 'Pause Session' : 'Resume Session'}
          </Button>
          <Button variant="outline" leftIcon={<Square className="w-4 h-4" />} onClick={() => navigate('/activity/start')}>
            Discard
          </Button>
        </div>
        <Button
          variant="primary"
          leftIcon={<CheckCircle2 className="w-4 h-4" />}
          loading={saving}
          onClick={() => void handleFinishAndSave()}
        >
          Finish & Save Session
        </Button>
      </Card>
    </div>
  );
}
