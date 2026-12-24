import { DIFFICULTIES, difficultyLabel, type Difficulty } from '@strikecode/core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { QueryView } from '@/components/QueryView';
import { Screen } from '@/components/Screen';
import { Choice, Message, Row, Section, Text } from '@/components/ui';
import { BulletList } from '@/features/BulletList';
import { CourseCard } from '@/features/cards';
import { useCatalogue } from '@/lib/queries';
import { space } from '@/theme';

export default function Category() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [level, setLevel] = useState<Difficulty | null>(null);
  const catalogue = useCatalogue();
  return (
    <Screen back="/explore">
      <QueryView query={catalogue}>
        {({ categories, courses }) => {
          const category = categories.find((item) => item.slug === slug);
          if (!category) return <Message title="Not found" body="This category doesn't exist or is no longer available." />;
          const all = courses.filter((course) => course.category_id === category.id);
          const levels = DIFFICULTIES.filter((item) => all.some((course) => course.difficulty === item));
          const shown = level ? all.filter((course) => course.difficulty === level) : all;
          return (
            <>
              <View style={{ gap: space.m }}>
                <Text variant="display">{category.name}</Text>
                <Text tone="muted">{category.overview}</Text>
              </View>
              <Section title="What you'll work on"><BulletList items={category.learning_objectives} /></Section>
              <Section title="Courses">
                {levels.length > 1 ? (
                  <Row role="radiogroup" style={{ flexWrap: 'wrap' }}>
                    {levels.map((item) => <Choice key={item} label={difficultyLabel[item]} selected={level === item} onPress={() => setLevel(level === item ? null : item)} />)}
                  </Row>
                ) : null}
                {shown.length ? shown.map((course) => <CourseCard key={course.id} course={course} />) : <Text tone="muted">No courses are published here yet.</Text>}
              </Section>
            </>
          );
        }}
      </QueryView>
    </Screen>
  );
}
