import { memo, useState } from "react";
import { getProductWebpSource } from "../utils/productImageSources.js";

const OptimizedProductImage = memo(function OptimizedProductImage({
  alt,
  className,
  height,
  src,
  width,
}) {
  const [loadedSource, setLoadedSource] = useState("");
  const isLoaded = loadedSource === src;
  const webpSource = getProductWebpSource(src);
  const imageClasses = [
    className,
    "product-image-fade",
    isLoaded ? "is-loaded" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <picture className={`product-image-picture ${className}-picture`}>
      {webpSource && (
        <source srcSet={webpSource} type="image/webp" />
      )}
      <img
        alt={alt}
        className={imageClasses}
        decoding="async"
        height={height}
        loading="lazy"
        onLoad={() => setLoadedSource(src)}
        src={src}
        width={width}
      />
    </picture>
  );
});

export default OptimizedProductImage;
