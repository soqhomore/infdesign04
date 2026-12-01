// Manuscript excerpts stand in for unavailable private attachments.
const scaleRecords={
  report:{title:'검사 결과지',excerpt:'평가자는 검사기가 표시한 대목을 원고에서 찾아 읽을 수 있다. 표현이 어떻게 바뀌었는지 살피려면 같은 대목의 두 판본이 필요하다.',note:'이 장면의 결과지는 전달 과정을 보여주는 도식이다. 해당 논문의 실제 검사 결과지는 확보되지 않았다.'},
  draft:{label:'초안',title:'초안 · 연구 구상',paragraph:2,excerpt:'주제를 정하고, 무엇이 유용할지 논의하고, 어떤 주장을 할지 결정했다.',note:'작성자의 원고에서 발췌. 비교할 초안과 최종본은 확보되지 않았다.'},
  history:{label:'수정 내용',title:'수정 내용 · 문장을 고친 이유',paragraph:13,excerpt:'연구 내용을 더 정확하게 전달하려고 고치는 문장 사이에, 의심받지 않으려고 고치는 문장이 섞였다.',note:'한 문장을 고칠 때 두 이유가 함께 작용할 수 있다. 같은 대목의 두 판본과 그에 대응하는 검사 기록은 확보되지 않았다.'},
  usage:{label:'AI 활용',title:'AI 활용 · 도움받은 범위',paragraph:2,excerpt:'AI는 문헌을 찾거나 표현을 다듬고 영어로 번역하는 과정에서 도움을 줬다.',note:'작성자가 원고에서 밝힌 활용 범위.'},
  research:{label:'연구 기록',title:'연구 기록 · 팀에서 맡은 일',excerpt:'팀이 함께 정한 내용에서 자신이 제안한 부분을 구분해 정리한다.',note:'요청에 뒤따를 수 있는 작업이다. 개인별 역할 기록은 확보되지 않았다.'},
  calendar:{label:'달력',title:'의혹 제기부터 절차 종결까지',value:'중앙값 12일',excerpt:'가운데 절반은 6~20일이 걸렸다. 학생이 대응에 직접 쓴 시간이 아니라 사건 처리에 걸린 기간이다.',note:'Munoz 외 (2026). 호주 한 대학의 2023~2025년 기록에서 생성형 AI 관련 의혹 1,162건을 분석한 연구. 논문은 기간을 전체 사례 기록에 대한 값으로 서술하며, 무혐의 집단의 기간을 따로 제시하지 않는다.',url:'https://link.springer.com/article/10.1007/s40979-026-00235-9'},
  cloud:{label:'걱정 구름',title:'부당한 의심에 대한 걱정',value:'52%',excerpt:'잘못한 일이 없는데 부정행위로 의심받는 일을 스트레스 요인으로 꼽은 응답자의 비율이다.',note:'Studiosity 의뢰 · YouGov 영국 학생 조사, 전체 응답자 2,373명. 실제 오탐을 경험한 비율을 물은 결과가 아니다.',url:'https://www.studiosity.com/blog/news-story-times-higher-education/'}
};

const requestTasks={
  draft:'여러 판본에서 해당 주장을 찾아 표현이 바뀐 대목을 대조한다.',
  usage:'검색·번역·표현 수정 가운데 해당 대목에 도움을 받은 일을 구분한다.',
  research:scaleRecords.research.excerpt
};

// Populate only with verified matching passages. Each version owns its segments
// ({text, changed}) and optional recorded result. authorReason is optional.
const manuscriptRevisionPair=null;

const meetingQuestions={
  revision:{title:'어느 부분을 수정했을까?',excerpt:'작성자의 설명 · '+scaleRecords.history.excerpt,
    note:'같은 대목의 초안과 수정본이 없어 바뀐 문구를 특정하기 어렵다.'},
  method:{title:'왜 이 방법을 선택했을까?',excerpt:'작성자는 팀원들과 주제를 정하고 무엇이 유용할지 논의했다고 썼다.',
    note:'확보한 원고에는 어떤 연구 방법들을 비교했고 왜 그중 하나를 골랐는지 적혀 있지 않다. 방법을 비교한 논문 대목이나 당시 논의 기록이 있으면 그 이유를 살펴볼 수 있다.'},
  role:{title:'팀에서 어떤 일을 맡았을까?',excerpt:'작성자는 팀원들과 연구 주제와 주장을 정했고, 문헌 검색과 번역, 표현을 다듬는 데 AI의 도움을 받았다고 썼다.',
    note:'누가 어떤 결정을 맡았는지 보여주는 개인별 기여 기록은 확보되지 않았다.'}
};
const gibsonCase={title:'켈리 깁슨의 수업',excerpt:'미국 오리건주의 고등학교 영어 교사 켈리 깁슨은 학생의 글쓰기 능력을 살펴볼 때 수업 중 손으로 쓴 에세이와 집에서 쓴 에세이를 함께 읽는다. 집에서 쓰는 과제에서는 AI 도구를 이용할 수 있다.',
  note:'Business Insider · 켈리 깁슨 인터뷰, 2024년 11월 14일',
  url:'https://www.businessinsider.com/teacher-ai-chatgpt-classroom-cheating-essays-2024-11'};
