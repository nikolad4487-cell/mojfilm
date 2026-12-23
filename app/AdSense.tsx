// React premješta async skriptu u <head> i učitava isti src samo jednom.
export default function AdSense() {
  return (
    <script
      async
      src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7801390256645241"
      crossOrigin="anonymous"
    />
  );
}
