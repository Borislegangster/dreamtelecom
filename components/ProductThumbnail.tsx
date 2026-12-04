'use client';

import React, { useState } from 'react';
import Image, { type StaticImageData } from 'next/image';
import { Cable, Cpu, Tv, Smartphone, Speaker, Refrigerator, Zap } from 'lucide-react';
import type { ProductImageKey } from '@/lib/types';

import tvImg from '@/src/assets/images/prod_tv_nasco_1796392777147.jpg';
import freezerImg from '@/src/assets/images/prod_freezer_hisense_1796392778187.jpg';
import phoneImg from '@/src/assets/images/prod_phone_samsung_1796392779518.jpg';
import laptopImg from '@/src/assets/images/prod_laptop_hp_1796392779227.jpg';
import speakerImg from '@/src/assets/images/prod_speaker_jbl_1796392778548.jpg';
import stabilizerImg from '@/src/assets/images/prod_stabilizer_voltage_1796392780157.jpg';

const IMAGE_MAP: Partial<Record<ProductImageKey, StaticImageData>> = {
  tv: tvImg,
  freezer: freezerImg,
  fridge: freezerImg,
  phone: phoneImg,
  laptop: laptopImg,
  speaker: speakerImg,
  stabilizer: stabilizerImg,
};

function FallbackIcon({ imageKey, className }: { imageKey: ProductImageKey; className?: string }) {
  switch (imageKey) {
    case 'tv':
      return <Tv className={className} />;
    case 'freezer':
    case 'fridge':
      return <Refrigerator className={className} />;
    case 'phone':
      return <Smartphone className={className} />;
    case 'laptop':
      return <Cpu className={className} />;
    case 'speaker':
      return <Speaker className={className} />;
    case 'stabilizer':
      return <Zap className={className} />;
    default:
      return <Cable className={className} />;
  }
}

export function ProductThumbnail({
  imageKey,
  alt,
  size = 'md',
}: {
  imageKey: ProductImageKey;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const src = IMAGE_MAP[imageKey];

  const containerClass =
    size === 'sm'
      ? 'relative h-11 w-14 shrink-0 overflow-hidden rounded-md bg-slate-100 border border-slate-200'
      : size === 'lg'
      ? 'relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-100 border border-slate-200'
      : 'relative aspect-[4/3] w-full overflow-hidden rounded-md bg-slate-100';

  if (!src || failed) {
    return (
      <div
        className={`${containerClass} flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500`}
      >
        <FallbackIcon imageKey={imageKey} className={size === 'sm' ? 'h-5 w-5' : 'h-8 w-8'} />
        {size !== 'sm' && (
          <span className="mt-1.5 text-[11px] font-medium text-slate-500">Accessoire</span>
        )}
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={size === 'sm' ? '56px' : '(max-width: 768px) 50vw, 240px'}
        className="object-cover"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
