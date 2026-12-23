import Image from "next/image";

type Service = "buyer" | "startup" | "match" | "date" | "video" | "journal" | "pass";

export default function ServiceArt({ kind }: { kind: Service }) {
  return (
    <Image
      src={`/scenes/${kind}.webp`}
      alt=""
      className="service-art"
      width={88}
      height={88}
      unoptimized
    />
  );
}
