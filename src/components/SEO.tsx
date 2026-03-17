import React, { useEffect } from 'react';

interface JsonLdProps {
  data: any;
}

export const JsonLd: React.FC<JsonLdProps> = ({ data }) => {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
};

export const Meta = ({ title, description, image, url }: { title?: string, description?: string, image?: string, url?: string }) => {
  useEffect(() => {
    if (title) {
      document.title = `${title} | ProStore Laos`;
      document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
      document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', title);
    }
    if (description) {
      document.querySelector('meta[name="description"]')?.setAttribute('content', description);
      document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
      document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', description);
    }
    if (image) {
      document.querySelector('meta[property="og:image"]')?.setAttribute('content', image);
      document.querySelector('meta[name="twitter:image"]')?.setAttribute('content', image);
    }
    if (url) {
      document.querySelector('meta[property="og:url"]')?.setAttribute('content', url);
      document.querySelector('meta[name="twitter:url"]')?.setAttribute('content', url);
    }
  }, [title, description, image, url]);

  return null;
};

export const BreadcrumbSchema = ({ items }: { items: { name: string, url: string }[] }) => {
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": items.map((item, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "name": item.name,
      "item": item.url.startsWith('http') ? item.url : `${window.location.origin}${item.url}`
    }))
  };

  return <JsonLd data={schema} />;
};

export const OrganizationSchema = ({ settings }: { settings: any }) => {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": settings.storeName || "ProStore",
    "url": window.location.origin,
    "logo": `${window.location.origin}/logo.png`,
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": settings.storePhone || "",
      "contactType": "customer service"
    },
    "sameAs": [
      settings.facebookUrl || "",
      settings.instagramUrl || "",
      settings.tiktokUrl || "",
      settings.youtubeUrl || ""
    ].filter(url => url !== "")
  };

  return <JsonLd data={schema} />;
};

export const ProductSchema = ({ product }: { product: any }) => {
  const schema = {
    "@context": "https://schema.org/",
    "@type": "Product",
    "name": product.name,
    "image": [product.image],
    "description": product.description || product.name,
    "sku": product.sku || product.id,
    "brand": {
      "@type": "Brand",
      "name": product.brand || "ProStore"
    },
    "offers": {
      "@type": "Offer",
      "url": `${window.location.origin}/product/${product.slug || product.id}`,
      "priceCurrency": "THB",
      "price": product.price,
      "availability": product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      "itemCondition": "https://schema.org/NewCondition"
    },
    "aggregateRating": product.rating ? {
      "@type": "AggregateRating",
      "ratingValue": product.rating,
      "reviewCount": product.reviewsCount || 1
    } : undefined
  };

  return <JsonLd data={schema} />;
};
