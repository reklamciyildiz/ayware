import { Service } from "encore.dev/service";

// Schools and institutions Ayware sells to (`schools` schema): the school, its licence, its team in the panel, its
// classes and the pupils' accounts. Pupils sign in with the school's code, a username and a password (`/auth/school`).
export default new Service("schools");
