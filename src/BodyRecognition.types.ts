export type BodyKeypoint = {
  name?: string;
  x: number;
  y: number;
  z?: number;
  score?: number;
  visibility?: number;
  presence?: number;
};

export type BodyPose = {
  id?: number;
  score?: number;
  keypoints: BodyKeypoint[];
  keypoints3D?: BodyKeypoint[];
};

export type BodyHand = {
  handedness?: string;
  score?: number;
  keypoints: BodyKeypoint[];
  keypoints3D?: BodyKeypoint[];
  gestures?: BodyHandGestures;
};

export type BodyHandGestures = {
  pinch: boolean;
  point: boolean;
  openPalm: boolean;
  grab: boolean;
  modelGesture?: { name: string; score: number };
};

export type Observer = {
  pose: BodyPose;
  id: number;
  keypoints: BodyKeypoint[];
  eyes: {
    left?: BodyKeypoint;
    right?: BodyKeypoint;
  };
  nose?: BodyKeypoint;
  score: number;
  distance?: number;
  ltrPosition?: number;
  middle?: boolean;
  first?: boolean;
};
