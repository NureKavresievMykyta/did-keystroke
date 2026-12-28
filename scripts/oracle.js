require('./core').oracle().catch(e=>{console.error(e.message);process.exitCode=1})
