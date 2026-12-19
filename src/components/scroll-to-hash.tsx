"use client";

import { useEffect } from "react";

/** Scrolls to the URL's #anchor once it is on the page: content that streams in after navigating misses the browser's own jump. */
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}
