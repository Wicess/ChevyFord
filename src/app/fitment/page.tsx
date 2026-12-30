import { permanentRedirect } from "next/navigation";

/**
 * The standalone "Shop by Vehicle" page was removed — the year/make/model finder
 * lives on the home page (`/#find`) and the marque menus now cover browsing by
 * vehicle. Keep the URL alive with a 301 so old links/bookmarks don't 404.
 */
export default function FitmentPage() {
  permanentRedirect("/#find");
}
