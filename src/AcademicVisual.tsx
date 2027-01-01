import { BookOpen, GraduationCap } from "lucide-react";
export default function AcademicVisual(){
 return <div className="studio-model" aria-hidden="true">
  <div className="model-shadow"/>
  <div className="model-book book-bottom"><div className="cover"/><div className="pages"/><div className="spine"/></div>
  <div className="model-book book-top"><div className="cover"><BookOpen/></div><div className="pages"/><div className="spine"/></div>
  <div className="model-cap"><div className="cap-top"><GraduationCap/></div><div className="cap-base"/></div>
 </div>;
}
