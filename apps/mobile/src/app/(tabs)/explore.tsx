import { formatMinutes, plural } from '@strikecode/core';
import { router } from 'expo-router';
import { View } from 'react-native';

import { QueryView } from '@/components/QueryView';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui';
import { PressableCard } from '@/features/cards';
import { useCatalogue } from '@/lib/queries';
import { space } from '@/theme';

export default function Explore() {
  const catalogue = useCatalogue();
  return (
    <Screen title="Explore" refreshing={catalogue.isRefetching} onRefresh={() => void catalogue.refetch()}>
      <QueryView query={catalogue}>
        {({ categories, courses }) => (
          <View style={{ gap: space.m }}>
            {categories.map((category) => {
              const own = courses.filter((course) => course.category_id === category.id);
              const lessons = own.reduce((sum, course) => sum + course.lesson_count, 0);
              const minutes = own.reduce((sum, course) => sum + course.total_minutes, 0);
              return (
                <PressableCard key={category.id} label={category.name} onPress={() => router.push({ pathname: '/category/[slug]', params: { slug: category.slug } })}>
                  <Text variant="title" role="none">{category.name}</Text>
                  <Text tone="muted">{category.overview}</Text>
                  <Text variant="label" tone={lessons ? 'accent' : 'muted'}>
                    {lessons ? `${plural(own.length, 'course')}, ${plural(lessons, 'lesson')}, ${formatMinutes(minutes)}` : 'No courses yet'}
                  </Text>
                </PressableCard>
              );
            })}
          </View>
        )}
      </QueryView>
    </Screen>
  );
}
