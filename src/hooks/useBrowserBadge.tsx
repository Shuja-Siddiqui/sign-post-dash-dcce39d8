import { useEffect, useRef } from 'react';

export const useBrowserBadge = () => {
  const originalTitle = useRef<string>('');
  const originalFavicon = useRef<string>('');

  useEffect(() => {
    // Store original title and favicon
    originalTitle.current = document.title;
    const faviconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    originalFavicon.current = faviconLink?.href || '/favicon.ico';
  }, []);

  const generateFaviconWithBadge = (count: number): Promise<string> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(originalFavicon.current);
        return;
      }

      canvas.width = 32;
      canvas.height = 32;

      // Load the original favicon image
      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      img.onload = () => {
        // Draw the original favicon
        ctx.drawImage(img, 0, 0, 32, 32);

        if (count > 0) {
          // Add red badge circle
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(24, 8, 8, 0, 2 * Math.PI);
          ctx.fill();

          // Add count text
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px Arial';
          ctx.textAlign = 'center';
          const displayCount = count > 99 ? '99+' : count.toString();
          ctx.fillText(displayCount, 24, 12);
        }

        resolve(canvas.toDataURL('image/png'));
      };

      img.onerror = () => {
        // Fallback to simple colored background if image fails to load
        ctx.fillStyle = '#10b981';
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('ES', 16, 20);

        if (count > 0) {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(24, 8, 8, 0, 2 * Math.PI);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px Arial';
          ctx.textAlign = 'center';
          const displayCount = count > 99 ? '99+' : count.toString();
          ctx.fillText(displayCount, 24, 12);
        }

        resolve(canvas.toDataURL('image/png'));
      };

      img.src = originalFavicon.current;
    });
  };

  const updateFavicon = (dataUrl: string) => {
    let faviconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    
    if (!faviconLink) {
      faviconLink = document.createElement('link');
      faviconLink.rel = 'icon';
      faviconLink.type = 'image/png';
      document.head.appendChild(faviconLink);
    }
    
    faviconLink.href = dataUrl;
  };

  const setBrowserBadge = async (count: number) => {
    // Update document title
    if (count > 0) {
      const displayCount = count > 99 ? '99+' : count.toString();
      document.title = `(${displayCount}) ${originalTitle.current}`;
    } else {
      document.title = originalTitle.current;
    }

    // Update favicon with badge
    try {
      const faviconWithBadge = await generateFaviconWithBadge(count);
      updateFavicon(faviconWithBadge);
    } catch (error) {
      console.error('Error updating favicon badge:', error);
    }
  };

  const clearBrowserBadge = () => {
    document.title = originalTitle.current;
    updateFavicon(originalFavicon.current);
  };

  return {
    setBrowserBadge,
    clearBrowserBadge
  };
};