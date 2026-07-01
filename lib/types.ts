export type Student = {
  id: string;
  full_name: string;
  school: string;
  grade: string;
  division: string;
  team_name: string | null;
  email: string | null;
  created_at: string;
};

export type Judge = {
  id: string;
  full_name: string;
  school_affiliation: string | null;
  email: string | null;
  created_at: string;
};

export type Problem = {
  id: string;
  division: string;
  round: string;
  problem_number: number;
  max_score: number;
  answer_key: string | null;
};

export type ProblemSet = {
  id: string;
  division: string;
  round: string;
  file_url: string;
  file_name: string;
  uploaded_at: string;
};

export type Score = {
  id: string;
  student_id: string;
  problem_id: string;
  judge_id: string | null;
  score: number;
  comment: string | null;
  created_at: string;
};
