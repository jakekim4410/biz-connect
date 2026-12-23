import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "BizConnect", short_name: "BizConnect", start_url: "/", scope: "/",
    display: "standalone", background_color: "#f4f7fa", theme_color: "#061332",
    icons: [192,512].map(size => ({src: "/connect-"+size+".png", sizes: size+"x"+size, type: "image/png"})),
  };
}
