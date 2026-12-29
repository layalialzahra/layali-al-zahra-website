import React from "react";
import { renderToString } from "react-dom/server";
import App from "./App";
import type { Item } from "./components/ContentDetailPage";
import type { HomePageReview } from "./components/HomePage";

export function render(pathname: string, reviews?: HomePageReview[], content?: Item, listing?: {items:any[];page:number;pages:number;total:number}): string {
  return renderToString(<App initialPathname={pathname} initialReviews={reviews} initialContent={content} initialList={listing} initialSSR={true} />);
}
