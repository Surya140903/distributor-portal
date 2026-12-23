"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const SLIDES = [
  {
    src: "/brand/login-pipes-stack.jpg",
    alt: "Plumbing pipes for Universal Pipes dealers",
  },
  {
    src: "/brand/login-pipes-rack.jpg",
    alt: "Pipe stock ready for distribution",
  },
  {
    src: "/brand/login-hero-fittings.jpg",
    alt: "Plumbing fittings catalog",
  },
] as const;

/** Soft crossfade of 3 images — fills its parent, no grid seams. */
export function LoginVisualPanel() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="absolute inset-0">
      {SLIDES.map((slide, i) => (
        <div
          key={slide.src}
          className={`absolute inset-0 transition-opacity duration-[1400ms] ease-in-out ${
            i === index ? "opacity-100" : "opacity-0"
          }`}
          aria-hidden={i !== index}
        >
          <Image
            src={slide.src}
            alt={slide.alt}
            fill
            priority={i === 0}
            quality={92}
            className="object-cover object-center"
            sizes="(max-width: 1024px) 100vw, 55vw"
          />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-[#031014]/90 via-[#031014]/35 to-[#031014]/20" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#031014]/25 to-transparent lg:from-transparent lg:to-[#031014]/40" />
    </div>
  );
}
