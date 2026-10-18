"use client";

import { useState } from "react";
import Image from "next/image";

export function UserAvatar({ name, image, className, size = 64 }: {
  name: string; image: string | null; className: string; size?: number;
}) {
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  return <span className={className}>
    {image && image !== brokenImage
      ? <Image src={image} alt="" width={size} height={size} unoptimized referrerPolicy="no-referrer" onError={() => setBrokenImage(image)} />
      : <span aria-hidden="true">{name.slice(0, 1)}</span>}
  </span>;
}
