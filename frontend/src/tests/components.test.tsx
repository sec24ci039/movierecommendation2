import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  Object.defineProperty(HTMLMediaElement.prototype, 'load', {
    configurable: true,
    value: vi.fn(),
  });
});
import type { MediaCardDTO, StreamingSourceDTO } from '@reelbay/shared';
import { MediaCard } from '../components/common/MediaCard';
import { ReelBayPlayer } from '../components/player/ReelBayPlayer';
import { ServerSelector } from '../components/player/ServerSelector';

afterEach(() => {
  cleanup();
});

const mp4Source: StreamingSourceDTO = {
  id: 'src-1',
  providerId: 'prov-1',
  providerKey: 'reelbay-mp4-direct',
  providerName: 'ReelBay MP4 Direct',
  serverNumber: 1,
  label: 'Server 1',
  sourceType: 'MP4',
  mediaUrl: '/media/sample-cc0.mp4',
  quality: '1080p',
  languageCode: 'en',
  isPrimary: true,
  isEnabled: true,
  verificationState: 'CONFIGURED',
  lastVerifiedAt: null,
  failureCount: 0,
  lastError: null,
  supportsPositionSync: true,
  subtitles: [
    {
      id: 'sub-1',
      languageCode: 'en',
      label: 'English (CC)',
      format: 'VTT',
      url: '/media/subtitles-en.vtt',
      isDefault: true,
    },
  ],
};

const iframeSource: StreamingSourceDTO = {
  ...mp4Source,
  id: 'src-2',
  providerId: 'prov-2',
  providerKey: 'iframe-vimeo-player',
  providerName: 'Vimeo Official Embed',
  serverNumber: 2,
  sourceType: 'IFRAME',
  mediaUrl: 'https://player.vimeo.com/video/12345',
  verificationState: 'UNKNOWN',
  supportsPositionSync: false,
  subtitles: [],
};

describe('ReelBay Frontend Components', () => {
  it('renders MediaCard with title, quality badge, and detail route', () => {
    const item: MediaCardDTO = {
      id: 'm1',
      tmdbId: 550,
      mediaType: 'MOVIE',
      title: 'Solar Horizon',
      slug: 'solar-horizon',
      overview: 'Space film',
      posterPath: null,
      backdropPath: null,
      releaseDate: '2026-08-14',
      year: 2026,
      runtime: 132,
      rating: 8.6,
      quality: '4K',
      languageCode: 'en',
      genres: ['Science Fiction'],
    };

    render(
      <MemoryRouter>
        <MediaCard item={item} rank={1} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Solar Horizon' })).toBeInTheDocument();
    expect(screen.getByText('4K')).toBeInTheDocument();
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/movie/m1');
  });

  it('ServerSelector shows empty message when no sources are configured and switches configured servers', () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <ServerSelector sources={[]} activeSource={null} onSelect={onSelect} />,
    );
    expect(screen.getByText(/No configured playback servers exist/i)).toBeInTheDocument();

    rerender(
      <ServerSelector
        sources={[mp4Source, iframeSource]}
        activeSource={mp4Source}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByText(/2 configured/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Vimeo Official Embed'));
    expect(onSelect).toHaveBeenCalledWith(iframeSource);
  });

  it('ReelBayPlayer hides unsupported controls for iframe sources and renders full controls for MP4', () => {
    const { rerender } = render(
      <ReelBayPlayer
        title="Solar Horizon"
        sources={[iframeSource]}
        activeSource={iframeSource}
        onSelectSource={vi.fn()}
      />,
    );

    expect(screen.getByTitle(/Solar Horizon — Vimeo Official Embed/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Seek timeline')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Playback settings')).not.toBeInTheDocument();

    rerender(
      <ReelBayPlayer
        title="Solar Horizon"
        sources={[mp4Source]}
        activeSource={mp4Source}
        onSelectSource={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Seek timeline')).toBeInTheDocument();
    expect(screen.getByLabelText('Playback settings')).toBeInTheDocument();
    expect(screen.getByLabelText('Subtitles')).toBeInTheDocument();
    expect(screen.getByLabelText('Fullscreen')).toBeInTheDocument();
  });
});
