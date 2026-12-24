export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      achievements: {
        Row: {
          code: string
          created_at: string
          description: string
          id: string
          metric: Database["public"]["Enums"]["achievement_metric"]
          threshold: number
          title: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          description: string
          id?: string
          metric: Database["public"]["Enums"]["achievement_metric"]
          threshold: number
          title: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          id?: string
          metric?: Database["public"]["Enums"]["achievement_metric"]
          threshold?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          id: boolean
          show_sample_content: boolean
          updated_at: string
        }
        Insert: {
          id?: boolean
          show_sample_content?: boolean
          updated_at?: string
        }
        Update: {
          id?: boolean
          show_sample_content?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json
          entity_id: string | null
          entity_type: string
          id: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          entity_id?: string | null
          entity_type: string
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          entity_id?: string | null
          entity_type?: string
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmarks: {
        Row: {
          created_at: string
          lesson_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          lesson_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          learning_objectives: string[]
          name: string
          overview: string
          position: number
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          learning_objectives?: string[]
          name: string
          overview: string
          position?: number
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          learning_objectives?: string[]
          name?: string
          overview?: string
          position?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      course_instructors: {
        Row: {
          course_id: string
          instructor_id: string
        }
        Insert: {
          course_id: string
          instructor_id: string
        }
        Update: {
          course_id?: string
          instructor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_instructors_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_instructors_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_instructors_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_instructors_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      course_prerequisites: {
        Row: {
          course_id: string
          required_course_id: string
        }
        Insert: {
          course_id: string
          required_course_id: string
        }
        Update: {
          course_id?: string
          required_course_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_prerequisites_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_prerequisites_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_prerequisites_required_course_id_fkey"
            columns: ["required_course_id"]
            isOneToOne: false
            referencedRelation: "course_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_prerequisites_required_course_id_fkey"
            columns: ["required_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          access: Database["public"]["Enums"]["access_tier"]
          category_id: string
          created_at: string
          description: string
          difficulty: Database["public"]["Enums"]["difficulty"]
          id: string
          is_sample: boolean
          learning_outcomes: string[]
          position: number
          published_at: string | null
          safety_information: string
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          summary: string
          title: string
          updated_at: string
        }
        Insert: {
          access?: Database["public"]["Enums"]["access_tier"]
          category_id: string
          created_at?: string
          description?: string
          difficulty?: Database["public"]["Enums"]["difficulty"]
          id?: string
          is_sample?: boolean
          learning_outcomes?: string[]
          position?: number
          published_at?: string | null
          safety_information?: string
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          access?: Database["public"]["Enums"]["access_tier"]
          category_id?: string
          created_at?: string
          description?: string
          difficulty?: Database["public"]["Enums"]["difficulty"]
          id?: string
          is_sample?: boolean
          learning_outcomes?: string[]
          position?: number
          published_at?: string | null
          safety_information?: string
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          completed_at: string | null
          course_id: string | null
          created_at: string
          id: string
          programme_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          programme_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          programme_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      instructor_credential_reviews: {
        Row: {
          created_at: string
          credential_id: string
          decision: Database["public"]["Enums"]["credential_status"]
          evidence_note: string
          id: string
          reviewed_by: string | null
        }
        Insert: {
          created_at?: string
          credential_id: string
          decision: Database["public"]["Enums"]["credential_status"]
          evidence_note: string
          id?: string
          reviewed_by?: string | null
        }
        Update: {
          created_at?: string
          credential_id?: string
          decision?: Database["public"]["Enums"]["credential_status"]
          evidence_note?: string
          id?: string
          reviewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "instructor_credential_reviews_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "instructor_credentials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_credential_reviews_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      instructor_credentials: {
        Row: {
          awarded_on: string | null
          created_at: string
          expires_on: string | null
          id: string
          instructor_id: string
          issuing_body: string
          status: Database["public"]["Enums"]["credential_status"]
          title: string
          updated_at: string
        }
        Insert: {
          awarded_on?: string | null
          created_at?: string
          expires_on?: string | null
          id?: string
          instructor_id: string
          issuing_body: string
          status?: Database["public"]["Enums"]["credential_status"]
          title: string
          updated_at?: string
        }
        Update: {
          awarded_on?: string | null
          created_at?: string
          expires_on?: string | null
          id?: string
          instructor_id?: string
          issuing_body?: string
          status?: Database["public"]["Enums"]["credential_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instructor_credentials_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_credentials_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      instructor_disciplines: {
        Row: {
          category_id: string
          instructor_id: string
        }
        Insert: {
          category_id: string
          instructor_id: string
        }
        Update: {
          category_id?: string
          instructor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instructor_disciplines_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_disciplines_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_disciplines_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      instructors: {
        Row: {
          biography: string
          created_at: string
          display_name: string
          id: string
          photo_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          updated_at: string
        }
        Insert: {
          biography?: string
          created_at?: string
          display_name: string
          id?: string
          photo_url?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
        }
        Update: {
          biography?: string
          created_at?: string
          display_name?: string
          id?: string
          photo_url?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
        }
        Relationships: []
      }
      lesson_content: {
        Row: {
          common_mistakes: string[]
          description: string
          lesson_id: string
          updated_at: string
          warm_up: string
        }
        Insert: {
          common_mistakes?: string[]
          description?: string
          lesson_id: string
          updated_at?: string
          warm_up?: string
        }
        Update: {
          common_mistakes?: string[]
          description?: string
          lesson_id?: string
          updated_at?: string
          warm_up?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_content_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          lesson_id: string
          position_seconds: number
          started_at: string
          status: Database["public"]["Enums"]["progress_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          lesson_id: string
          position_seconds?: number
          started_at?: string
          status?: Database["public"]["Enums"]["progress_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          lesson_id?: string
          position_seconds?: number
          started_at?: string
          status?: Database["public"]["Enums"]["progress_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_steps: {
        Row: {
          created_at: string
          id: string
          instruction: string
          lesson_id: string
          position: number
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          instruction: string
          lesson_id: string
          position: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          instruction?: string
          lesson_id?: string
          position?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_steps_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_video_sources: {
        Row: {
          asset_id: string | null
          error_message: string | null
          playback_id: string | null
          provider: Database["public"]["Enums"]["video_provider"]
          updated_at: string
          upload_id: string | null
          video_id: string
        }
        Insert: {
          asset_id?: string | null
          error_message?: string | null
          playback_id?: string | null
          provider: Database["public"]["Enums"]["video_provider"]
          updated_at?: string
          upload_id?: string | null
          video_id: string
        }
        Update: {
          asset_id?: string | null
          error_message?: string | null
          playback_id?: string | null
          provider?: Database["public"]["Enums"]["video_provider"]
          updated_at?: string
          upload_id?: string | null
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_video_sources_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: true
            referencedRelation: "lesson_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_videos: {
        Row: {
          created_at: string
          duration_seconds: number | null
          id: string
          lesson_id: string
          status: Database["public"]["Enums"]["video_status"]
          thumbnail_url: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          lesson_id: string
          status?: Database["public"]["Enums"]["video_status"]
          thumbnail_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          lesson_id?: string
          status?: Database["public"]["Enums"]["video_status"]
          thumbnail_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_videos_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          course_id: string
          created_at: string
          estimated_minutes: number
          id: string
          is_free_preview: boolean
          is_sample: boolean
          position: number
          practice_mode: Database["public"]["Enums"]["practice_mode"]
          practice_seconds: number | null
          published_at: string | null
          reviewed_at: string | null
          reviewed_by_instructor_id: string | null
          safety_notes: string[]
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          summary: string
          title: string
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          estimated_minutes: number
          id?: string
          is_free_preview?: boolean
          is_sample?: boolean
          position: number
          practice_mode?: Database["public"]["Enums"]["practice_mode"]
          practice_seconds?: number | null
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by_instructor_id?: string | null
          safety_notes?: string[]
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          estimated_minutes?: number
          id?: string
          is_free_preview?: boolean
          is_sample?: boolean
          position?: number
          practice_mode?: Database["public"]["Enums"]["practice_mode"]
          practice_seconds?: number | null
          published_at?: string | null
          reviewed_at?: string | null
          reviewed_by_instructor_id?: string | null
          safety_notes?: string[]
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_reviewed_by_instructor_id_fkey"
            columns: ["reviewed_by_instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_reviewed_by_instructor_id_fkey"
            columns: ["reviewed_by_instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_records: {
        Row: {
          body: string
          created_at: string
          error_message: string | null
          id: string
          read_at: string | null
          status: Database["public"]["Enums"]["delivery_status"]
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          error_message?: string | null
          id?: string
          read_at?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          error_message?: string | null
          id?: string
          read_at?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"]
          created_at: string
          display_name: string | null
          id: string
          onboarded_at: string | null
          time_zone: string
          updated_at: string
        }
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"]
          created_at?: string
          display_name?: string | null
          id: string
          onboarded_at?: string | null
          time_zone?: string
          updated_at?: string
        }
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"]
          created_at?: string
          display_name?: string | null
          id?: string
          onboarded_at?: string | null
          time_zone?: string
          updated_at?: string
        }
        Relationships: []
      }
      programme_days: {
        Row: {
          day_number: number
          guidance: string
          id: string
          is_rest_day: boolean
          programme_id: string
          title: string
        }
        Insert: {
          day_number: number
          guidance?: string
          id?: string
          is_rest_day?: boolean
          programme_id: string
          title: string
        }
        Update: {
          day_number?: number
          guidance?: string
          id?: string
          is_rest_day?: boolean
          programme_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "programme_days_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
        ]
      }
      programme_lessons: {
        Row: {
          lesson_id: string
          position: number
          programme_day_id: string
        }
        Insert: {
          lesson_id: string
          position?: number
          programme_day_id: string
        }
        Update: {
          lesson_id?: string
          position?: number
          programme_day_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programme_lessons_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_lessons_programme_day_id_fkey"
            columns: ["programme_day_id"]
            isOneToOne: false
            referencedRelation: "programme_days"
            referencedColumns: ["id"]
          },
        ]
      }
      programmes: {
        Row: {
          access: Database["public"]["Enums"]["access_tier"]
          created_at: string
          description: string
          difficulty: Database["public"]["Enums"]["difficulty"]
          duration_days: number
          id: string
          is_sample: boolean
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at: string
        }
        Insert: {
          access?: Database["public"]["Enums"]["access_tier"]
          created_at?: string
          description?: string
          difficulty?: Database["public"]["Enums"]["difficulty"]
          duration_days: number
          id?: string
          is_sample?: boolean
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at?: string
        }
        Update: {
          access?: Database["public"]["Enums"]["access_tier"]
          created_at?: string
          description?: string
          difficulty?: Database["public"]["Enums"]["difficulty"]
          duration_days?: number
          id?: string
          is_sample?: boolean
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      quiz_answer_keys: {
        Row: {
          answer_id: string
          explanation: string
          question_id: string
        }
        Insert: {
          answer_id: string
          explanation?: string
          question_id: string
        }
        Update: {
          answer_id?: string
          explanation?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_answer_keys_question_id_answer_id_fkey"
            columns: ["question_id", "answer_id"]
            isOneToOne: false
            referencedRelation: "quiz_answers"
            referencedColumns: ["question_id", "id"]
          },
          {
            foreignKeyName: "quiz_answer_keys_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: true
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_answers: {
        Row: {
          id: string
          position: number
          question_id: string
          text: string
        }
        Insert: {
          id?: string
          position: number
          question_id: string
          text: string
        }
        Update: {
          id?: string
          position?: number
          question_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          answers: Json
          created_at: string
          id: string
          passed: boolean
          quiz_id: string
          score_percent: number
          user_id: string
        }
        Insert: {
          answers: Json
          created_at?: string
          id?: string
          passed: boolean
          quiz_id: string
          score_percent: number
          user_id: string
        }
        Update: {
          answers?: Json
          created_at?: string
          id?: string
          passed?: boolean
          quiz_id?: string
          score_percent?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          id: string
          position: number
          prompt: string
          quiz_id: string
        }
        Insert: {
          id?: string
          position: number
          prompt: string
          quiz_id: string
        }
        Update: {
          id?: string
          position?: number
          prompt?: string
          quiz_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          pass_percent: number
          status: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          pass_percent?: number
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          pass_percent?: number
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_entitlements: {
        Row: {
          created_at: string
          current_period_ends_at: string | null
          entitlement: string
          grace_period_ends_at: string | null
          id: string
          is_sandbox: boolean
          product_id: string | null
          provider: string
          provider_event_at: string | null
          status: Database["public"]["Enums"]["entitlement_status"]
          store: string | null
          updated_at: string
          user_id: string
          will_renew: boolean
        }
        Insert: {
          created_at?: string
          current_period_ends_at?: string | null
          entitlement?: string
          grace_period_ends_at?: string | null
          id?: string
          is_sandbox?: boolean
          product_id?: string | null
          provider: string
          provider_event_at?: string | null
          status: Database["public"]["Enums"]["entitlement_status"]
          store?: string | null
          updated_at?: string
          user_id: string
          will_renew?: boolean
        }
        Update: {
          created_at?: string
          current_period_ends_at?: string | null
          entitlement?: string
          grace_period_ends_at?: string | null
          id?: string
          is_sandbox?: boolean
          product_id?: string | null
          provider?: string
          provider_event_at?: string | null
          status?: Database["public"]["Enums"]["entitlement_status"]
          store?: string | null
          updated_at?: string
          user_id?: string
          will_renew?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "subscription_entitlements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          status: Database["public"]["Enums"]["support_status"]
          subject: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          status?: Database["public"]["Enums"]["support_status"]
          subject: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          status?: Database["public"]["Enums"]["support_status"]
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      training_sessions: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          local_date: string
          practice_seconds: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          local_date: string
          practice_seconds?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          local_date?: string
          practice_seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_sessions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          achievement_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          achievement_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_achievements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_disciplines: {
        Row: {
          category_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_disciplines_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_disciplines_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          analytics_consent: boolean
          announcements: boolean
          created_at: string
          days_per_week: number | null
          experience_level: Database["public"]["Enums"]["difficulty"] | null
          minutes_per_day: number | null
          objective: Database["public"]["Enums"]["training_objective"] | null
          training_reminders: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          analytics_consent?: boolean
          announcements?: boolean
          created_at?: string
          days_per_week?: number | null
          experience_level?: Database["public"]["Enums"]["difficulty"] | null
          minutes_per_day?: number | null
          objective?: Database["public"]["Enums"]["training_objective"] | null
          training_reminders?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          analytics_consent?: boolean
          announcements?: boolean
          created_at?: string
          days_per_week?: number | null
          experience_level?: Database["public"]["Enums"]["difficulty"] | null
          minutes_per_day?: number | null
          objective?: Database["public"]["Enums"]["training_objective"] | null
          training_reminders?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      course_overview: {
        Row: {
          access: Database["public"]["Enums"]["access_tier"] | null
          category_id: string | null
          difficulty: Database["public"]["Enums"]["difficulty"] | null
          id: string | null
          is_sample: boolean | null
          lesson_count: number | null
          position: number | null
          slug: string | null
          status: Database["public"]["Enums"]["content_status"] | null
          summary: string | null
          title: string | null
          total_minutes: number | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      instructor_profiles: {
        Row: {
          biography: string | null
          display_name: string | null
          id: string | null
          is_verified: boolean | null
          photo_url: string | null
          status: Database["public"]["Enums"]["content_status"] | null
        }
        Insert: {
          biography?: string | null
          display_name?: string | null
          id?: string | null
          is_verified?: never
          photo_url?: string | null
          status?: Database["public"]["Enums"]["content_status"] | null
        }
        Update: {
          biography?: string | null
          display_name?: string | null
          id?: string | null
          is_verified?: never
          photo_url?: string | null
          status?: Database["public"]["Enums"]["content_status"] | null
        }
        Relationships: []
      }
    }
    Functions: {
      can_open_lesson: { Args: { p_lesson_id: string }; Returns: boolean }
      complete_lesson: {
        Args: { p_lesson_id: string; p_practice_seconds?: number }
        Returns: Json
      }
      complete_onboarding: {
        Args: {
          p_category_ids?: string[]
          p_days_per_week?: number
          p_experience_level?: Database["public"]["Enums"]["difficulty"]
          p_minutes_per_day?: number
          p_objective?: Database["public"]["Enums"]["training_objective"]
          p_time_zone: string
        }
        Returns: undefined
      }
      delete_my_account: { Args: never; Returns: undefined }
      has_premium_access: { Args: never; Returns: boolean }
      my_training_summary: { Args: never; Returns: Json }
      record_lesson_review: {
        Args: { p_instructor_id: string; p_lesson_id: string }
        Returns: undefined
      }
      review_credential: {
        Args: {
          p_credential_id: string
          p_decision: Database["public"]["Enums"]["credential_status"]
          p_evidence_note: string
        }
        Returns: undefined
      }
      save_lesson_position: {
        Args: { p_lesson_id: string; p_seconds: number }
        Returns: undefined
      }
      start_lesson: {
        Args: { p_lesson_id: string }
        Returns: {
          completed_at: string | null
          created_at: string
          lesson_id: string
          position_seconds: number
          started_at: string
          status: Database["public"]["Enums"]["progress_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "lesson_progress"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      access_tier: "free" | "premium"
      account_status: "active" | "suspended"
      achievement_metric:
        | "lessons_completed"
        | "courses_completed"
        | "streak_days"
      app_role: "admin" | "content_editor" | "support"
      content_status: "draft" | "in_review" | "published" | "archived"
      credential_status: "unverified" | "pending" | "verified" | "rejected"
      delivery_status: "queued" | "sent" | "delivered" | "failed"
      difficulty: "beginner" | "intermediate" | "advanced"
      entitlement_status:
        | "active"
        | "grace_period"
        | "cancelled"
        | "billing_issue"
        | "expired"
        | "refunded"
      practice_mode: "solo" | "supervised_partner" | "instructor_led"
      progress_status: "in_progress" | "completed"
      support_status: "open" | "in_progress" | "resolved"
      training_objective: "self_defence" | "martial_arts" | "both"
      video_provider: "mux" | "cloudflare_stream"
      video_status: "awaiting_upload" | "processing" | "ready" | "errored"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      access_tier: ["free", "premium"],
      account_status: ["active", "suspended"],
      achievement_metric: [
        "lessons_completed",
        "courses_completed",
        "streak_days",
      ],
      app_role: ["admin", "content_editor", "support"],
      content_status: ["draft", "in_review", "published", "archived"],
      credential_status: ["unverified", "pending", "verified", "rejected"],
      delivery_status: ["queued", "sent", "delivered", "failed"],
      difficulty: ["beginner", "intermediate", "advanced"],
      entitlement_status: [
        "active",
        "grace_period",
        "cancelled",
        "billing_issue",
        "expired",
        "refunded",
      ],
      practice_mode: ["solo", "supervised_partner", "instructor_led"],
      progress_status: ["in_progress", "completed"],
      support_status: ["open", "in_progress", "resolved"],
      training_objective: ["self_defence", "martial_arts", "both"],
      video_provider: ["mux", "cloudflare_stream"],
      video_status: ["awaiting_upload", "processing", "ready", "errored"],
    },
  },
} as const

