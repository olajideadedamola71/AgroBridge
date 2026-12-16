import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const imageDirectory = path.resolve("public/images");
const imageFiles = (await readdir(imageDirectory)).filter((file) =>
  /\.(?:jpe?g|png)$/i.test(file),
);

for (const file of imageFiles) {
  const sourcePath = path.join(imageDirectory, file);
  const outputPath = `${sourcePath.replace(/\.[^.]+$/, "")}.webp`;

  await sharp(sourcePath)
    .rotate()
    .resize({
      width: 1200,
      height: 1200,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80, effort: 6 })
    .toFile(outputPath);

  const [source, optimized] = await Promise.all([
    stat(sourcePath),
    stat(outputPath),
  ]);
  console.log(
    `${file}: ${source.size} -> ${optimized.size} bytes (${Math.round((1 - optimized.size / source.size) * 100)}% smaller)`,
  );
}
