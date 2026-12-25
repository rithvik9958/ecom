'use client';

import { useState } from 'react';
import {
  Plus, Trash2, Edit2, Film, Search, ExternalLink,
  Play, MousePointerClick, Hand, Image as ImageIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import CustomSelect from '@/components/ui/CustomSelect';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import DataTable from '@/components/dashboard/DataTable';
import StatusSwitch from '@/components/dashboard/StatusSwitch';
import ConfirmDeleteModal from '@/components/dashboard/ConfirmDeleteModal';

export function extractInstagramShortcode(url) {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  return match ? match[1] : null;
}

export function isDirectVideoUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url.trim());
}

export default function InstagramVideosConfig({ config, onChange }) {
  const {
    title = 'Follow Us on Instagram',
    bgColor = 'transparent',
    playMode = 'hover', // 'hover' | 'click'
    slides = [],
  } = config;

  const [editingIndex, setEditingIndex] = useState(null);
  const [deleteIndex, setDeleteIndex] = useState(null);
  const [togglingIndex, setTogglingIndex] = useState(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('order');

  const filteredSlides = slides
    .map((s, idx) => ({ ...s, _origIdx: idx }))
    .filter((s) => {
      const q = search.toLowerCase();
      return (
        (s.title || '').toLowerCase().includes(q) ||
        (s.instagramUrl || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sort === 'a-z') return (a.title || '').localeCompare(b.title || '');
      if (sort === 'z-a') return (b.title || '').localeCompare(a.title || '');
      return 0;
    });

  const isEditing = editingIndex !== null;
  const currentSlide = isEditing ? slides[editingIndex] : null;

  const update = (field, val) => {
    onChange({ ...config, [field]: val });
  };

  const addSlide = () => {
    const next = [
      ...slides,
      {
        title: `Reel ${slides.length + 1}`,
        instagramUrl: '',
        thumbnail: '',
        isVisible: true,
      },
    ];
    onChange({ ...config, slides: next });
    setEditingIndex(next.length - 1);
  };

  const removeSlide = (idx) => {
    onChange({ ...config, slides: slides.filter((_, i) => i !== idx) });
    setDeleteIndex(null);
  };

  const toggleSlideStatus = (idx) => {
    setTogglingIndex(idx);
    const next = [...slides];
    const cur = next[idx]?.isVisible !== false;
    next[idx] = { ...next[idx], isVisible: !cur };
    onChange({ ...config, slides: next });
    setTimeout(() => setTogglingIndex(null), 400);
  };

  const updateCurrentSlide = (field, val) => {
    if (editingIndex === null) return;
    const next = [...slides];
    next[editingIndex] = { ...next[editingIndex], [field]: val };
    onChange({ ...config, slides: next });
  };

  const handleBulkDelete = async (selectedIndices) => {
    const next = slides.filter((_, idx) => !selectedIndices.includes(String(idx)));
    onChange({ ...config, slides: next });
  };

  const columns = [
    {
      key: 'preview',
      label: 'Video',
      render: (row) => {
        const shortcode = extractInstagramShortcode(row.instagramUrl);
        return (
          <div className="flex items-center gap-3">
            <div className="w-12 h-16 rounded-lg bg-gradient-to-br from-pink-500/20 via-purple-500/20 to-amber-500/20 border border-border overflow-hidden flex items-center justify-center shrink-0">
              {row.thumbnail ? (
                <img src={row.thumbnail} alt="" className="w-full h-full object-cover" />
              ) : (
                <Film className="w-5 h-5 text-pink-500" />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm text-foreground truncate">{row.title || 'Untitled Reel'}</div>
              <div className="text-[11px] text-muted-foreground truncate max-w-[260px]">
                {shortcode
                  ? `Instagram Reel · /${shortcode}`
                  : isDirectVideoUrl(row.instagramUrl)
                    ? 'Direct Video URL'
                    : row.instagramUrl || 'No link added'}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'link',
      label: 'Source',
      render: (row) =>
        row.instagramUrl ? (
          <a
            href={row.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            Open Link <ExternalLink className="w-3 h-3" />
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'status',
      label: 'Visible',
      render: (row) => (
        <StatusSwitch
          checked={row.isVisible !== false}
          loading={togglingIndex === row._origIdx}
          onCheckedChange={() => toggleSlideStatus(row._origIdx)}
          label={row.isVisible !== false ? 'Active' : 'Hidden'}
        />
      ),
    },
    {
      key: 'actions',
      align: 'right',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setEditingIndex(row._origIdx)}
          >
            <Edit2 className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={() => setDeleteIndex(row._origIdx)}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Section Settings Card */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <Film className="w-5 h-5 text-pink-500" />
              Instagram Videos Settings
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Display Instagram Reels or video links in a sleek horizontal carousel with custom playback controls.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Section Title
            </label>
            <Input
              value={title}
              onChange={(e) => update('title', e.target.value)}
              placeholder="Follow Us on Instagram"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Background Color
            </label>
            <Input
              value={bgColor}
              onChange={(e) => update('bgColor', e.target.value)}
              placeholder="transparent or #f9fafb"
            />
          </div>
        </div>

        {/* Playback Approach Selector */}
        <div className="space-y-2 pt-2 border-t border-border/50">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Video Playback Approach
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => update('playMode', 'hover')}
              className={`flex items-start gap-3 p-4 rounded-xl border text-left transition-all ${
                playMode === 'hover'
                  ? 'border-primary bg-primary/5 ring-1 ring-primary shadow-sm'
                  : 'border-border bg-background hover:bg-muted/40'
              }`}
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                playMode === 'hover' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}>
                <MousePointerClick className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-foreground">Play on Hover</div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Videos start playing automatically when a customer hovers over a card.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => update('playMode', 'click')}
              className={`flex items-start gap-3 p-4 rounded-xl border text-left transition-all ${
                playMode === 'click'
                  ? 'border-primary bg-primary/5 ring-1 ring-primary shadow-sm'
                  : 'border-border bg-background hover:bg-muted/40'
              }`}
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                playMode === 'click' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}>
                <Hand className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-foreground">Play / Pause Button</div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Customers click the Play / Pause button on the card to control playback.
                </p>
              </div>
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Note: Mute / Unmute control is always available on every card. For instant hover autoplay with mute/unmute, direct `.mp4` video URLs work best; Instagram Reel links render via Instagram&apos;s official embed player.
          </p>
        </div>
      </div>

      {/* Videos List Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Instagram videos..."
              className="pl-9"
            />
          </div>
          <CustomSelect
            value={sort}
            onChange={(val) => setSort(val)}
            options={[
              { value: 'order', label: 'Default Order' },
              { value: 'a-z', label: 'Title A–Z' },
              { value: 'z-a', label: 'Title Z–A' },
            ]}
          />
        </div>
        <Button type="button" onClick={addSlide} className="gap-2">
          <Plus className="w-4 h-4" /> Add Instagram Video
        </Button>
      </div>

      {/* Data Table */}
      <DataTable
        data={filteredSlides.map((s) => ({ ...s, _id: String(s._origIdx) }))}
        columns={columns}
        onBulkDelete={handleBulkDelete}
        emptyMessage="No Instagram videos added yet. Click 'Add Instagram Video' to get started."
      />

      {/* Edit Modal */}
      <Dialog open={isEditing} onOpenChange={(open) => { if (!open) setEditingIndex(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Film className="w-5 h-5 text-pink-500" />
              {currentSlide?.title ? `Edit: ${currentSlide.title}` : 'Edit Instagram Video'}
            </DialogTitle>
          </DialogHeader>

          {currentSlide && (
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Video Title / Caption
                </label>
                <Input
                  value={currentSlide.title || ''}
                  onChange={(e) => updateCurrentSlide('title', e.target.value)}
                  placeholder="e.g. Herbal Tea Morning Ritual"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Instagram Video / Reel URL *
                </label>
                <Input
                  value={currentSlide.instagramUrl || ''}
                  onChange={(e) => updateCurrentSlide('instagramUrl', e.target.value)}
                  placeholder="https://www.instagram.com/reel/ABC123xyz/ or direct .mp4 URL"
                />
                <p className="text-[11px] text-muted-foreground">
                  Paste any public Instagram Reel/Post link (<code>instagram.com/reel/...</code>) or a direct <code>.mp4</code> video link for native hover-play &amp; mute/unmute controls.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  Cover / Poster Image URL (Optional)
                </label>
                <Input
                  value={currentSlide.thumbnail || ''}
                  onChange={(e) => updateCurrentSlide('thumbnail', e.target.value)}
                  placeholder="https://... (Recommended: 9:16 vertical, e.g. 540×960 px)"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border/50">
                <span className="text-sm font-medium text-foreground">Visible on Homepage</span>
                <StatusSwitch
                  checked={currentSlide.isVisible !== false}
                  onCheckedChange={(val) => updateCurrentSlide('isVisible', val)}
                  label={currentSlide.isVisible !== false ? 'Active' : 'Hidden'}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">Done</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDeleteModal
        isOpen={deleteIndex !== null}
        onClose={() => setDeleteIndex(null)}
        onConfirm={() => removeSlide(deleteIndex)}
        title="Delete Instagram Video"
        message="Are you sure you want to remove this Instagram video from the homepage section?"
      />
    </div>
  );
}
