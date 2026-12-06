/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets phones on the same Wi-Fi load the dev server without origin warnings.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*'],
};
export default nextConfig;
