// Static export for GitHub Pages. Site lives at https://deftercobra.github.io/GuavaOS
const isProd = process.env.NODE_ENV === 'production';
module.exports = {
  output: 'export',
  basePath: isProd ? '/GuavaOS' : '',
  images: { unoptimized: true },
  trailingSlash: true,
};
