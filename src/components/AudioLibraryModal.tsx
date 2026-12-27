import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  CloudDownload,
  Film,
  Heart,
  Music,
  Pause,
  Play,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import bgAlAqsa from '../assets/images/bg_al_aqsa_1797195845465.jpg';
import bgAtlasMountains from '../assets/images/bg_atlas_mountains_1797195847419.jpg';
import bgDesertDunes from '../assets/images/bg_desert_dunes_1797195847189.jpg';
import bgKaaba from '../assets/images/bg_kaaba_1797195845711.jpg';
import bgMasjidNabawi from '../assets/images/bg_masjid_nabawi_1797195846681.jpg';
import bgSeaCalm from '../assets/images/bg_sea_calm_1797195846229.jpg';
import type {SoundEffectId} from '../types/atlas';
import {ambientAudioEngine} from '../utils/audioSynth';
import {ProBadge} from './ProBadge';

export type AudioLibraryTab = 'vedette' | 'local' | 'effets';

export interface LocalAudioEntry {
  id: string;
  name: string;
  durationSec: number;
  url: string;
  addedAt: number;
}

interface VedetteTrack {
  id: string;
  title: string;
  artist: string;
  duration: string;
  durationSec: number;
  tag: string;
  category: 'graves' | 'detente' | 'joyeux' | 'romantique';
  cover: string;
  baseFreq: number;
}

interface AlbumCard {
  id: string;
  title: string;
  countLabel: string;
  cover: string;
  category: 'graves' | 'detente' | 'joyeux' | 'romantique';
}

interface SfxCatalogItem {
  id: string;
  name: string;
  duration: string;
  category: 'dramatique' | 'horreur' | 'transition' | 'nature';
  cover: string;
  sfxId: SoundEffectId;
}

const ALBUMS: AlbumCard[] = [
  {
    id: 'alb-detente',
    title: 'Nuits Calmes',
    countLabel: '6 titres',
    cover: bgSeaCalm,
    category: 'detente',
  },
  {
    id: 'alb-graves',
    title: 'Horizons Atlas',
    countLabel: '5 titres',
    cover: bgAtlasMountains,
    category: 'graves',
  },
  {
    id: 'alb-joyeux',
    title: 'Dunes Dorées',
    countLabel: '4 titres',
    cover: bgDesertDunes,
    category: 'joyeux',
  },
  {
    id: 'alb-romantique',
    title: 'Sérénité',
    countLabel: '5 titres',
    cover: bgMasjidNabawi,
    category: 'romantique',
  },
];

const VEDETTE_TRACKS: VedetteTrack[] = [
  {
    id: 'vt-1',
    title: 'Brise du Matin',
    artist: 'Atlas Lofi',
    duration: '01:45',
    durationSec: 105,
    tag: 'Lofi',
    category: 'detente',
    cover: bgSeaCalm,
    baseFreq: 220,
  },
  {
    id: 'vt-2',
    title: 'Silences d’Atlas',
    artist: 'Studio Nord',
    duration: '02:18',
    durationSec: 138,
    tag: 'Lofi',
    category: 'detente',
    cover: bgAtlasMountains,
    baseFreq: 196,
  },
  {
    id: 'vt-3',
    title: 'Lumière Paisible',
    artist: 'Medina Waves',
    duration: '01:32',
    durationSec: 92,
    tag: 'Lofi',
    category: 'detente',
    cover: bgMasjidNabawi,
    baseFreq: 246.94,
  },
  {
    id: 'vt-4',
    title: 'Ombres Profondes',
    artist: 'Nocturne',
    duration: '02:04',
    durationSec: 124,
    tag: 'Lofi',
    category: 'graves',
    cover: bgKaaba,
    baseFreq: 146.83,
  },
  {
    id: 'vt-5',
    title: 'Désert Minuit',
    artist: 'Sahara Pulse',
    duration: '02:40',
    durationSec: 160,
    tag: 'Lofi',
    category: 'graves',
    cover: bgDesertDunes,
    baseFreq: 130.81,
  },
  {
    id: 'vt-6',
    title: 'Aube Claire',
    artist: 'Rif Acoustic',
    duration: '01:52',
    durationSec: 112,
    tag: 'Lofi',
    category: 'joyeux',
    cover: bgAlAqsa,
    baseFreq: 261.63,
  },
  {
    id: 'vt-7',
    title: 'Souvenir Doux',
    artist: 'Atlas Lofi',
    duration: '02:11',
    durationSec: 131,
    tag: 'Lofi',
    category: 'romantique',
    cover: bgMasjidNabawi,
    baseFreq: 233.08,
  },
  {
    id: 'vt-8',
    title: 'Horizons Lents',
    artist: 'Mer Calme',
    duration: '01:58',
    durationSec: 118,
    tag: 'Lofi',
    category: 'romantique',
    cover: bgSeaCalm,
    baseFreq: 207.65,
  },
];

const SFX_CATEGORIES: Array<{
  id: 'dramatique' | 'horreur' | 'transition' | 'nature';
  label: string;
  cover: string;
}> = [
  {id: 'dramatique', label: 'Dramatique', cover: bgAtlasMountains},
  {id: 'horreur', label: 'Horreur', cover: bgKaaba},
  {id: 'transition', label: 'Transition', cover: bgDesertDunes},
  {id: 'nature', label: 'Nature', cover: bgSeaCalm},
];

const SFX_ITEMS: SfxCatalogItem[] = [
  {
    id: 'fx-rain',
    name: 'Pluie douce',
    duration: '00:12',
    category: 'nature',
    cover: bgSeaCalm,
    sfxId: 'rain',
  },
  {
    id: 'fx-wind',
    name: 'Vent du désert',
    duration: '00:15',
    category: 'dramatique',
    cover: bgDesertDunes,
    sfxId: 'wind',
  },
  {
    id: 'fx-chime',
    name: 'Carillon lumineux',
    duration: '00:08',
    category: 'transition',
    cover: bgMasjidNabawi,
    sfxId: 'chime',
  },
  {
    id: 'fx-night',
    name: 'Nuit profonde',
    duration: '00:18',
    category: 'horreur',
    cover: bgKaaba,
    sfxId: 'night',
  },
  {
    id: 'fx-birds',
    name: 'Oiseaux du matin',
    duration: '00:14',
    category: 'nature',
    cover: bgAlAqsa,
    sfxId: 'birds',
  },
  {
    id: 'fx-swell',
    name: 'Souffle grave',
    duration: '00:06',
    category: 'dramatique',
    cover: bgAtlasMountains,
    sfxId: 'wind',
  },
];

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/** Generate a real soft ambient stereo-compatible WAV Blob URL so tracks truly play offline */
function buildAmbientWavUrl(baseFreq: number, durationSec = 10): string {
  const sampleRate = 22050;
  const numSamples = Math.max(sampleRate, Math.floor(sampleRate * durationSec));
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const freqs = [baseFreq, baseFreq * 1.25, baseFreq * 1.5];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const env =
      Math.min(1, t / 0.6) *
      Math.min(1, (durationSec - t) / 0.8) *
      (0.75 + 0.25 * Math.sin(2 * Math.PI * 0.22 * t));
    let sample = 0;
    for (let k = 0; k < freqs.length; k++) {
      sample += Math.sin(2 * Math.PI * freqs[k] * t) / (freqs.length + k * 0.5);
    }
    const clamped = Math.max(-1, Math.min(1, sample * env * 0.28));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return URL.createObjectURL(new Blob([buffer], {type: 'audio/wav'}));
}

interface AudioLibraryModalProps {
  open: boolean;
  initialTab: AudioLibraryTab;
  activeSfxId: SoundEffectId;
  activeMusicName: string | null;
  localFiles: LocalAudioEntry[];
  onClose: () => void;
  onSelectMusicTrack: (entry: {name: string; url: string; durationSec: number}) => void;
  onSelectSfx: (sfxId: SoundEffectId, name: string) => void;
  onOpenDevicePicker: () => void;
  onExtractFromVideo: (file: File) => void;
  onToggleFavoriteLocal?: (id: string) => void;
  hasProAccess?: boolean;
  onOpenProModal?: () => void;
}

export const AudioLibraryModal: React.FC<AudioLibraryModalProps> = ({
  open,
  initialTab,
  activeSfxId,
  activeMusicName,
  localFiles,
  onClose,
  onSelectMusicTrack,
  onSelectSfx,
  onOpenDevicePicker,
  onExtractFromVideo,
  hasProAccess = false,
  onOpenProModal,
}) => {
  const [tab, setTab] = useState<AudioLibraryTab>(initialTab);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    'favorites' | 'graves' | 'detente' | 'joyeux' | 'romantique'
  >('detente');
  const [localFilter, setLocalFilter] = useState<'fav' | 'recent' | 'all'>('all');
  const [selectedSfxCat, setSelectedSfxCat] = useState<
    'all' | 'dramatique' | 'horreur' | 'transition' | 'nature'
  >('all');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [downloadedIds, setDownloadedIds] = useState<Record<string, string>>({});
  const [previewId, setPreviewId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const extractInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    } else {
      previewAudioRef.current?.pause();
      ambientAudioEngine.stop();
      setPreviewId(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    return () => {
      previewAudioRef.current?.pause();
      ambientAudioEngine.stop();
    };
  }, []);

  const filteredVedette = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VEDETTE_TRACKS.filter((tr) => {
      const matchQuery =
        !q || tr.title.toLowerCase().includes(q) || tr.artist.toLowerCase().includes(q);
      if (!matchQuery) return false;
      if (selectedCategory === 'favorites') return favorites.includes(tr.id);
      return tr.category === selectedCategory;
    });
  }, [searchQuery, selectedCategory, favorites]);

  const filteredLocal = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = localFiles.filter((f) => !q || f.name.toLowerCase().includes(q));
    if (localFilter === 'fav') return list.filter((f) => favorites.includes(f.id));
    if (localFilter === 'recent') return [...list].sort((a, b) => b.addedAt - a.addedAt);
    return list;
  }, [localFiles, searchQuery, localFilter, favorites]);

  const filteredSfx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SFX_ITEMS.filter((fx) => {
      const matchQ = !q || fx.name.toLowerCase().includes(q);
      if (!matchQ) return false;
      if (selectedSfxCat === 'all') return true;
      return fx.category === selectedSfxCat;
    });
  }, [searchQuery, selectedSfxCat]);

  if (!open) return null;

  const toggleFav = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleDownloadOrUseTrack = (track: VedetteTrack) => {
    let url = downloadedIds[track.id];
    if (!url) {
      url = buildAmbientWavUrl(track.baseFreq, 12);
      setDownloadedIds((prev) => ({...prev, [track.id]: url}));
    }
    onSelectMusicTrack({
      name: track.title,
      url,
      durationSec: 12,
    });
    onClose();
  };

  const handlePreviewTrack = (track: VedetteTrack) => {
    if (previewId === track.id) {
      previewAudioRef.current?.pause();
      setPreviewId(null);
      return;
    }
    let url = downloadedIds[track.id];
    if (!url) {
      url = buildAmbientWavUrl(track.baseFreq, 10);
      setDownloadedIds((prev) => ({...prev, [track.id]: url}));
    }
    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio();
    }
    previewAudioRef.current.src = url;
    previewAudioRef.current.currentTime = 0;
    previewAudioRef.current.play().catch(() => {});
    setPreviewId(track.id);
    previewAudioRef.current.onended = () => setPreviewId(null);
  };

  const handlePreviewSfx = (fx: SfxCatalogItem) => {
    if (previewId === fx.id) {
      ambientAudioEngine.stop();
      setPreviewId(null);
      return;
    }
    ambientAudioEngine.startSFX(fx.sfxId, 0.75);
    setPreviewId(fx.id);
    window.setTimeout(() => {
      ambientAudioEngine.stop();
      setPreviewId((curr) => (curr === fx.id ? null : curr));
    }, 2600);
  };

  return (
    <div
      dir="ltr"
      className="editor-theme-scope fixed inset-0 z-[70] bg-[#000000] text-white flex flex-col overflow-hidden select-none"
    >
      <input
        ref={extractInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onExtractFromVideo(file);
            onClose();
          }
          e.target.value = '';
        }}
      />

      {/* TOP BAR: Back arrow | 3 tabs (Vedette, Ma Musique, Effets) with emerald underline | Search */}
      <header className="pt-safe shrink-0 bg-[#1A1A1A] h-[52px] px-2 flex items-center justify-between border-b border-white/5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Retour"
          className="w-10 h-10 flex items-center justify-center text-white active:opacity-70 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5" strokeWidth={2} />
        </button>

        <nav className="flex items-center justify-center gap-5 h-full">
          {(
            [
              {id: 'vedette', label: 'Vedette'},
              {id: 'local', label: 'Ma Musique'},
              {id: 'effets', label: 'Effets'},
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative h-full flex items-center text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'text-white font-semibold' : 'text-[#CCCCCC] font-normal'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#FFC400] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            setSearchOpen((prev) => !prev);
            if (searchOpen) setSearchQuery('');
          }}
          aria-label="Rechercher"
          className="w-10 h-10 flex items-center justify-center text-white active:opacity-70 cursor-pointer shrink-0"
        >
          {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" strokeWidth={1.8} />}
        </button>
      </header>

      {searchOpen && (
        <div className="shrink-0 bg-[#1A1A1A] px-3 py-2 border-b border-white/5">
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher une musique ou un effet..."
            className="w-full h-9 rounded-xl bg-[#222222] px-3 text-xs text-white placeholder-[#AAAAAA] outline-none"
          />
        </div>
      )}

      {/* SCROLLABLE BODY */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4 pb-safe">
        {/* Shared dark gray rounded button: "Extraire l'audio de la vidéo" */}
        {tab !== 'effets' && (
          <button
            type="button"
            onClick={() => extractInputRef.current?.click()}
            className="w-full h-11 rounded-xl bg-[#222222] hover:bg-[#333333] px-4 flex items-center justify-between text-[13px] text-white font-medium active:opacity-85 cursor-pointer"
          >
            <span>Extraire l'audio de la vidéo</span>
            <Film className="w-[18px] h-[18px] text-[#CCCCCC]" strokeWidth={1.8} />
          </button>
        )}

        {/* TAB 1: VEDETTE */}
        {tab === 'vedette' && (
          <div className="space-y-4">
            {/* Albums row */}
            <section className="space-y-2.5">
              <h2 className="text-[14px] font-semibold text-white">Albums</h2>
              <div className="flex gap-2.5 overflow-x-auto pb-1 tools-strip-scroll">
                {ALBUMS.map((alb) => (
                  <button
                    key={alb.id}
                    type="button"
                    onClick={() => setSelectedCategory(alb.category)}
                    className="w-[104px] shrink-0 text-left space-y-1.5 cursor-pointer active:opacity-80"
                  >
                    <div className="w-[104px] h-[104px] rounded-xl overflow-hidden bg-[#222222] relative">
                      <img
                        src={alb.cover}
                        alt={alb.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      <span className="absolute bottom-1.5 left-2 right-2 text-[11px] font-semibold text-white truncate">
                        {alb.title}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Category chips row */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 tools-strip-scroll">
              <button
                type="button"
                onClick={() => setSelectedCategory('favorites')}
                aria-label="Favoris"
                className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                  selectedCategory === 'favorites'
                    ? 'bg-[#FFC400] text-[#000000]'
                    : 'bg-[#222222] text-white'
                }`}
              >
                <Heart className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
              {(
                [
                  {id: 'graves', label: 'Graves'},
                  {id: 'detente', label: 'Détente'},
                  {id: 'joyeux', label: 'Joyeux'},
                  {id: 'romantique', label: 'Romantique'},
                ] as const
              ).map((chip) => {
                const active = selectedCategory === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setSelectedCategory(chip.id)}
                    className={`h-8 px-4 rounded-full text-[12px] font-medium shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#FFC400] text-[#000000]'
                        : 'bg-[#222222] text-white/90 hover:bg-[#333333]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* Song list */}
            <div className="divide-y divide-white/5">
              {filteredVedette.length === 0 ? (
                <p className="text-center text-xs text-[#CCCCCC] py-8">
                  Aucun titre dans cette catégorie.
                </p>
              ) : (
                filteredVedette.map((track, idx) => {
                  const isPreviewing = previewId === track.id;
                  const isDownloaded = Boolean(downloadedIds[track.id]);
                  const isActive = activeMusicName === track.title;
                  const isLocked = !hasProAccess && idx >= 2;
                  const handleTrackAction = () => {
                    if (isLocked) {
                      onOpenProModal?.();
                      return;
                    }
                    handleDownloadOrUseTrack(track);
                  };
                  return (
                    <div
                      key={track.id}
                      className="flex items-center gap-3 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => handlePreviewTrack(track)}
                        className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#222222] shrink-0 cursor-pointer"
                      >
                        <img
                          src={track.cover}
                          alt={track.title}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-black/30 flex items-center justify-center text-white">
                          {isPreviewing ? (
                            <Pause className="w-4 h-4 fill-white" />
                          ) : (
                            <Play className="w-4 h-4 fill-white ms-0.5" />
                          )}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleTrackAction}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-medium text-white truncate">
                            {track.title}
                          </span>
                          {isLocked && <ProBadge locked compact />}
                          {isActive && (
                            <Check className="w-3.5 h-3.5 text-[#FFC400] shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-[#CCCCCC] font-mono">
                            {track.duration}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#222222] text-[#CCCCCC]">
                            {track.tag}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={handleTrackAction}
                        aria-label={`Télécharger ${track.title}`}
                        className="w-9 h-9 flex items-center justify-center text-[#CCCCCC] hover:text-white active:opacity-70 cursor-pointer shrink-0"
                      >
                        {isLocked ? (
                          <ProBadge locked compact />
                        ) : isDownloaded ? (
                          <span className="text-[11px] font-semibold text-[#FFC400]">
                            Util.
                          </span>
                        ) : (
                          <CloudDownload className="w-5 h-5" strokeWidth={1.7} />
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MA MUSIQUE */}
        {tab === 'local' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLocalFilter('fav')}
                  aria-label="Favoris"
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                    localFilter === 'fav'
                      ? 'bg-[#FFC400] text-[#000000]'
                      : 'bg-[#222222] text-white/90'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => setLocalFilter('recent')}
                  aria-label="Récents"
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                    localFilter === 'recent'
                      ? 'bg-[#FFC400] text-[#000000]'
                      : 'bg-[#222222] text-white/90'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => setLocalFilter('all')}
                  className={`h-8 px-4 rounded-full text-[12px] font-medium cursor-pointer ${
                    localFilter === 'all'
                      ? 'bg-[#FFC400] text-[#000000]'
                      : 'bg-[#222222] text-white/90'
                  }`}
                >
                  Tout
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenDevicePicker}
                className="text-[11px] font-semibold tracking-wide text-[#FFC400] hover:opacity-85 whitespace-nowrap cursor-pointer"
              >
                {'OUVERT DU >'}
              </button>
            </div>

            {filteredLocal.length === 0 ? (
              <div className="py-12 flex flex-col items-center gap-3 text-center">
                <div className="w-12 h-12 rounded-xl bg-[#222222] flex items-center justify-center text-[#CCCCCC]">
                  <Music className="w-6 h-6" strokeWidth={1.6} />
                </div>
                <p className="text-xs text-[#CCCCCC]">
                  Aucun fichier audio importé pour le moment.
                </p>
                <button
                  type="button"
                  onClick={onOpenDevicePicker}
                  className="h-9 px-4 rounded-full bg-[#222222] hover:bg-[#333333] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importer un fichier</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {filteredLocal.map((file) => {
                  const isActive = activeMusicName === file.name;
                  return (
                    <div key={file.id} className="flex items-center gap-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectMusicTrack({
                            name: file.name,
                            url: file.url,
                            durationSec: file.durationSec,
                          });
                          onClose();
                        }}
                        className="w-11 h-11 rounded-xl bg-[#222222] flex items-center justify-center text-[#CCCCCC] shrink-0 cursor-pointer"
                      >
                        <Music className="w-5 h-5" strokeWidth={1.6} />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectMusicTrack({
                            name: file.name,
                            url: file.url,
                            durationSec: file.durationSec,
                          });
                          onClose();
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-[13px] font-medium text-white truncate">
                          {file.name}
                        </div>
                        <div className="text-[11px] font-mono text-[#CCCCCC]">
                          {formatDuration(file.durationSec)}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleFav(file.id)}
                        aria-label="Favori"
                        className={`w-8 h-8 flex items-center justify-center cursor-pointer ${
                          favorites.includes(file.id) ? 'text-[#EC4899]' : 'text-[#CCCCCC]'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${favorites.includes(file.id) ? 'fill-[#EC4899]' : ''}`}
                        />
                      </button>

                      {isActive && <Check className="w-4 h-4 text-[#FFC400] shrink-0" />}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: EFFETS */}
        {tab === 'effets' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onOpenDevicePicker}
              className="w-full h-11 rounded-xl bg-[#222222] hover:bg-[#333333] px-4 flex items-center justify-center gap-2 text-[13px] text-white font-medium cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Importée</span>
            </button>

            <div className="flex gap-2.5 overflow-x-auto pb-1 tools-strip-scroll">
              {SFX_CATEGORIES.map((cat) => {
                const active = selectedSfxCat === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setSelectedSfxCat((prev) => (prev === cat.id ? 'all' : cat.id))
                    }
                    className={`w-[88px] shrink-0 rounded-xl overflow-hidden bg-[#222222] relative cursor-pointer ${
                      active ? 'ring-2 ring-[#FFC400]' : ''
                    }`}
                  >
                    <div className="w-[88px] h-[64px] relative">
                      <img
                        src={cat.cover}
                        alt={cat.label}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                        <span className="text-[11px] font-semibold text-white">
                          {cat.label}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-white/5">
              {filteredSfx.map((fx, idx) => {
                const isActive = activeSfxId === fx.sfxId;
                const isPreviewing = previewId === fx.id;
                const isLocked = !hasProAccess && idx >= 2;
                const handleSfxUse = () => {
                  if (isLocked) {
                    onOpenProModal?.();
                    return;
                  }
                  onSelectSfx(fx.sfxId, fx.name);
                  onClose();
                };
                return (
                  <div key={fx.id} className="flex items-center gap-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => handlePreviewSfx(fx)}
                      className="relative w-11 h-11 rounded-xl overflow-hidden bg-[#222222] shrink-0 cursor-pointer"
                    >
                      <img src={fx.cover} alt={fx.name} className="w-full h-full object-cover" />
                      <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white">
                        {isPreviewing ? (
                          <Pause className="w-3.5 h-3.5 fill-white" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSfxUse}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium text-white truncate">{fx.name}</span>
                        {isLocked && <ProBadge locked compact />}
                      </div>
                      <div className="text-[11px] font-mono text-[#CCCCCC]">{fx.duration}</div>
                    </button>

                    <button
                      type="button"
                      onClick={handleSfxUse}
                      className={`h-7 px-3 rounded-full text-[11px] font-medium cursor-pointer shrink-0 flex items-center gap-1 ${
                        isLocked
                          ? 'bg-[#2E2A12] border border-[#FFC400]/60 text-[#FFC400]'
                          : isActive
                            ? 'bg-[#FFC400] text-[#000000]'
                            : 'bg-[#222222] text-white/90 hover:bg-[#333333]'
                      }`}
                    >
                      {isLocked ? <ProBadge locked compact /> : isActive ? 'Actif' : 'Util.'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
