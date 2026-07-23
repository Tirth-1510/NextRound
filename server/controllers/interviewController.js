import fs from 'fs'
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import { askAi } from '../services/openRouter.js'
import { json } from 'stream/consumers'
import User from '../models/user.js'
import Interview from '../models/interview.js'

export const analyzeResume = async (req,res) => {
    try {
        if(!req.file){
            return res.status(400).json({message: "Resume required"})
        }
        const filepath = req.file.path

        const fileBuffer = await fs.promises.readFile(filepath)
        const uint8Array = new Uint8Array(fileBuffer)

        const pdf = await pdfjsLib.getDocument({data:uint8Array}).promise
        
        let resumeText = "";


        for(let pageNum = 1; pageNum <= pdf.numPages; pageNum++){
            const page = await pdf.getPage(pageNum);
            const content = await page.getTextContent();

            const pageText = content.items.map(item => item.str).join(" ")
            resumeText += pageText + "\n"
        } 


        resumeText = resumeText
            .replace(/\s+/g, " ")
            .trim()

        const messages = [
            {
                role: "system",
                content: `
                Extract structured data from resume.

                Return strictly JSON:

                {
                    "role": "string",
                    "experience": "string",
                    "projects": ["project1", "project2"],
                    "skills": ["skill1", "skill2"]
                }
                `
            },
            {
                role: "user",
                content: resumeText
            }
        ];


        const aiResponse = await askAi(messages)

        const parsed = JSON.parse(
            aiResponse.slice(
                aiResponse.indexOf("{"),
                aiResponse.lastIndexOf("}") + 1
            )
        )

        fs.unlinkSync(filepath)

        res.json({
            role: parsed.role,
            experience : parsed.experience,
            projects: parsed.projects,
            skills: parsed.skills,
            resumeText
        })

    } catch (error) {
        console.error(error);
        
        if(req.file && fs.existsSync(req.file.path)){
            fs.unlinkSync(req.file.path)
        }

        return res.status(500).json({message: error.message});
    }
}

export const generateQuestions = async(req, res) => {
    try {
        let {role, experience, mode, resumeText, projects, skills} = req.body

        role = role?.trim()
        experience = experience?.trim()
        mode = mode?.trim()

        if(!role || !experience || !mode){
            return res.status(400).json({message: "Role, Experience and Mode are required."})
        }

        const user = await User.findById(req.userId)

        if(!user){
            return res.status(404).json({
                message: "User not found."
            })
        }

        if(user.credits < 50){
            return res.status(400).json({
                message: "Not enough credits. Minimum 50 required."
            })
        }

        const projectText = Array.isArray(projects) && projects.length ? projects.join(", ") : "None"

        const skillsText = Array.isArray(skills) && skills.length ? skills.join(", ") : "None"

        const safeResume = resumeText?.trim() || "None"

        const userPrompt = `
            Role: ${role}
            Experience: ${experience}
            InterviewMode: ${mode}
            Projects: ${projectText}
            Skills: ${skillsText}
            Resume: ${safeResume}
        `
        if(!userPrompt.trim()){
            return res.status(400).json({
                message: "Prompt content is empty."
            })
        }

        const messages = [
            {
                role: "system",
                content: `
                    You are a real human interviewer conducting a professional interview.

                    Speak in simple, natural English as if you are directly talking to the candidate.

                    Generate exactly 15 interview questions.

                    Strict Rules: 
                    - Each question must contain between 15 and 25 words.
                    - Each question must be a single complete sentence.
                    - Do Not number them.
                    - Do Not add explanations.
                    - Do Not add extra text before or after.
                    - One question per line only.
                    - Keep language simple and conversational.
                    - Questions must feel practical and realistic.
                    - IMPORTANT: Ask each question directly to the candidate using second-person pronouns ("you", "your", "yours"). For example, instead of asking "What is the difference between SQL and NoSQL?", ask "How would you decide whether to use a SQL or NoSQL database in your next project?".

                    Difficulty progression:
                    Questions 1 to 5 -> easy
                    Questions 6 to 10 -> medium
                    Questions 11 to 15 -> hard

                    Make questions based on the candidate role, experience, projects, interviewMode, skills, and resume details
                `
            },
            {
                role: "user",
                content: userPrompt
            }
        ]

        const aiResponse = await askAi(messages)

        if(!aiResponse || !aiResponse.trim()){
            return res.status(500).json({message: "AI returned empty response."})
        }

        const questionsArray = aiResponse
          .split("\n")
          .map(q => q.trim())
          .filter(q => q.length > 0)
          .slice(0, 15)
        
        if(questionsArray.length === 0){
            return res.status(500).json({
                message: "AI failed to generate questions."
            })
        }

        user.credits -= 50
        await user.save()

        const interview = await Interview.create({
            userId: user._id,
            role,
            experience,
            mode,
            resumeText: safeResume,
            questions: questionsArray.map((q, index) => {
                let difficulty = "medium";
                let timeLimit = 90;
                if (index < 5) {
                    difficulty = "easy";
                    timeLimit = 60;
                } else if (index < 10) {
                    difficulty = "medium";
                    timeLimit = 90;
                } else {
                    difficulty = "hard";
                    timeLimit = 120;
                }
                return {
                    question: q,
                    difficulty,
                    timeLimit
                };
            })
        })

        res.json({
            interviewId: interview._id,
            creditsLeft: user.credits,
            userName: user.name,
            questions: interview.questions
        })

    } catch (error) {
        return res.status(500).json({message: `failed to create interview ${error.message || error}`})
    }
}

export const submitAnswer = async (req,res) => {
    try {
        const {interviewId, questionIndex, answer, timeTaken} = req.body

        const interview = await Interview.findById(interviewId)
        const question = interview.questions[questionIndex]

        // If no answer
        if(!answer){
            question.score = 0
            question.feedback = "You did not submit an answer."
            question.answer = ""

            await interview.save()

            return res.json({
                feedback: question.feedback
            })
        }

        // If time exceed
        if(timeTaken > question.timeLimit){
            question.score = 0
            question.feedback = "Time limit exceeded. Answer not evaluated."
            question.answer = answer

            await interview.save()

            return res.json({
                feedback: question.feedback
            })
        }

        const messages = [
            {
                role: "system",
                content: `
                    You are a professional human interviewer evaluating a candidate's answer in a real interview.

                    Evaluate naturally and fairly, like a real person would.

                    Score the answer in these areas (0 to 10): 

                    1. Confidence - Does the answer sound clear, confident, and well-presented?
                    2. Communication - Is the language simple, clear, and easy to understand?
                    3. Correctness - Is the answer accurate, relevant, and complete?

                    Rules:
                    - Be realistic and unbiased.
                    - Do not give random high scores.
                    - If the answer is weak, score low.
                    - If the answer is strong and detailed, score high.
                    - Consider clarity, structure, and relevance.

                    Calculate: 
                    finalScore = average of confidence, communication, and correctness (rounded to nearest whole number).

                    Feedback Rules:
                    - Write natural human feedback.
                    - 10 to 15 words only.
                    - Sound like real interview feedback.
                    - Can suggest improvement if needed.
                    - Do Not repeat the question.
                    - Do Not explain scoring.
                    - keep tone professional and honest.

                    Return ONLY valid JSON in this format:
                    {
                        "confidence": number,
                        "communication": number,
                        "correctness": number,
                        "finalScore": number,
                        "feedback": "short human feedback"
                    }
                `
            },
            {
                role: "user",
                content: `
                    Question: ${question.question}
                    Answer: ${answer}
                `
            }
        ]

        const aiResponse = await askAi(messages)

        const parsed = JSON.parse(aiResponse)

        question.answer = answer
        question.confidence = parsed.confidence
        question.communication = parsed.communication
        question.correctness = parsed.correctness
        question.score = parsed.finalScore
        question.feedback = parsed.feedback

        await interview.save()

        return res.status(200).json({feedback: parsed.feedback})

    } catch (error) {
        return res.status(500).json({message: `failed to submit answer ${error}`})
    }
}

export const finishInterview = async (req, res) => {
    try {
        const { interviewId } = req.body;

        if (!interviewId) {
            return res.status(400).json({
                message: "Interview ID is required."
            });
        }

        const interview = await Interview.findById(interviewId);

        if (!interview) {
            return res.status(404).json({
                message: "Interview not found."
            });
        }

        const totalQuestions = interview.questions.length;

        let totalScore = 0;
        let totalConfidence = 0;
        let totalCommunication = 0;
        let totalCorrectness = 0;

        interview.questions.forEach((q) => {
            totalScore += q.score || 0;
            totalConfidence += q.confidence || 0;
            totalCommunication += q.communication || 0;
            totalCorrectness += q.correctness || 0;
        });

        const finalScore =
            totalQuestions > 0 ? totalScore / totalQuestions : 0;

        const avgConfidence =
            totalQuestions > 0 ? totalConfidence / totalQuestions : 0;

        const avgCommunication =
            totalQuestions > 0 ? totalCommunication / totalQuestions : 0;

        const avgCorrectness =
            totalQuestions > 0 ? totalCorrectness / totalQuestions : 0;

        interview.finalScore = Number(finalScore.toFixed(1));
        interview.status = "Completed";

        await interview.save();

        return res.status(200).json({
            finalScore: Number(finalScore.toFixed(1)),
            confidence: Number(avgConfidence.toFixed(1)),
            communication: Number(avgCommunication.toFixed(1)),
            correctness: Number(avgCorrectness.toFixed(1)),
            questionWiseScore: interview.questions.map((q) => ({
                question: q.question,
                answer: q.answer || "",
                score: q.score || 0,
                feedback: q.feedback || "",
                confidence: q.confidence || 0,
                communication: q.communication || 0,
                correctness: q.correctness || 0,
            })),
        });

    } catch (error) {
        console.error("Finish Interview Error:", error);

        return res.status(500).json({
            message: error.message,
        });
    }
};


export const getMyInterviews = async (req, res) => {
    try {
        const interview = await Interview.find({userId:req.userId})
        .sort({createdAt: -1})
        .select("role experience mode finalScore status createdAt")

        return res.status(200).json(interview)
    } catch (error) {
        return res.status(500).json({message: `failed to find currentUser Interview ${error.message || error}`})
    }
}

export const getInterviewReport = async (req, res) => {
    try {
        const interview = await Interview.findById(req.params.id);

        if (!interview) {
            return res.status(404).json({
                message: "Interview not found."
            });
        }

        const totalQuestions = interview.questions.length;

        let totalConfidence = 0;
        let totalCommunication = 0;
        let totalCorrectness = 0;

        interview.questions.forEach((q) => {
            totalConfidence += q.confidence || 0;
            totalCommunication += q.communication || 0;
            totalCorrectness += q.correctness || 0;
        });

        const avgConfidence =
            totalQuestions > 0 ? totalConfidence / totalQuestions : 0;

        const avgCommunication =
            totalQuestions > 0 ? totalCommunication / totalQuestions : 0;

        const avgCorrectness =
            totalQuestions > 0 ? totalCorrectness / totalQuestions : 0;

        return res.status(200).json({
            finalScore: interview.finalScore || 0,
            confidence: Number(avgConfidence.toFixed(1)),
            communication: Number(avgCommunication.toFixed(1)),
            correctness: Number(avgCorrectness.toFixed(1)),
            questionWiseScore: interview.questions,
        });

    } catch (error) {
        console.error("Get Interview Report Error:", error);

        return res.status(500).json({
            message: error.message,
        });
    }
};