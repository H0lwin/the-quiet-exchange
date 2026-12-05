export type ApiReview = {
  id: number;
  listing_id: string;
  item?: string;
  buyer: string;
  rating: number;
  comment: string;
  created_at: string;
};

export function averageRating(reviews: ApiReview[]): number {
  if (reviews.length === 0) return 0;
  return reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;
}

export function ratingBuckets(reviews: ApiReview[]): { rating: number; count: number; percent: number }[] {
  const total = reviews.length || 1;
  return [5, 4, 3, 2, 1].map((rating) => {
    const count = reviews.filter((review) => review.rating === rating).length;
    return { rating, count, percent: Math.round((count / total) * 100) };
  });
}

export function reviewDate(value: string): string {
  return value.replace("T", " ").slice(0, 16);
}
