export interface TopicCreateDto {
  title: string;
  slug?: string | null;
  description?: string | null;
  orderIndex?: number;
}

export interface TopicUpdateDto {
  id: string;
  title: string;
  slug?: string | null;
  description?: string | null;
  orderIndex?: number;
}

export interface TopicResponseDto {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  orderIndex: number;
  aspectsCount: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface AspectCreateDto {
  title: string;
  slug?: string | null;
  description?: string | null;
  orderIndex?: number;
}

export interface AspectUpdateDto {
  id: string;
  title: string;
  slug?: string | null;
  description?: string | null;
  orderIndex?: number;
}

export interface AspectResponseDto {
  id: string;
  topicId: string;
  title: string;
  slug: string;
  description?: string | null;
  orderIndex: number;
  categoriesCount: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CategoryCreateDto {
  title: string;
  slug?: string | null;
  description?: string | null;
  orderIndex?: number;
}

export interface CategoryUpdateDto {
  id: string;
  title: string;
  slug?: string | null;
  description?: string | null;
  orderIndex?: number;
}

export interface CategoryResponseDto {
  id: string;
  aspectId: string;
  title: string;
  slug: string;
  description?: string | null;
  orderIndex: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface TopicDetailResponseDto extends TopicResponseDto {
  aspects: AspectResponseDto[];
}

export interface AspectDetailResponseDto extends AspectResponseDto {
  categories: CategoryResponseDto[];
}

export interface CategoryOverviewDto {
  id: string;
  title: string;
  slug: string;
  articleCount: number;
}

export interface AspectOverviewDto {
  id: string;
  title: string;
  slug: string;
  categories: CategoryOverviewDto[];
}

export interface TopicOverviewDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  aspects: AspectOverviewDto[];
}
