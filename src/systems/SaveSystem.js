const SAVES_KEY='zerobrick.saves.v1';
const SETTINGS_KEY='zerobrick.settings.v1';
const PROFILE_KEY='zerobrick.profile.v1';

export class SaveSystem {
  constructor(){this.saves=this.read(SAVES_KEY,[]);}
  read(key,fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback;}catch{return fallback;}}
  write(key,value){localStorage.setItem(key,JSON.stringify(value));}
  getSettings(defaults){return {...defaults,...this.read(SETTINGS_KEY,{})};}
  saveSettings(settings){this.write(SETTINGS_KEY,settings);}
  getProfile(){
    let profile=this.read(PROFILE_KEY,null);
    if(!profile){profile={nickname:'Игрок',id:String(Math.floor(10000000+Math.random()*90000000)),avatar:'./icons/avatar.svg'};this.saveProfile(profile);}
    return profile;
  }
  saveProfile(profile){this.write(PROFILE_KEY,profile);}
  createSave({mapKey,name,objects,environment,player}){
    const save={id:crypto.randomUUID?.()||`${Date.now()}_${Math.random()}`,mapKey,name:name?.trim()||`${mapKey} — ${new Date().toLocaleString('ru-RU')}`,createdAt:new Date().toISOString(),objects,environment,player};
    const list=this.read(SAVES_KEY,[]);list.unshift(save);this.write(SAVES_KEY,list);this.saves=list;return save;
  }
  list(){this.saves=this.read(SAVES_KEY,[]);return this.saves;}
  get(id){return this.list().find(s=>s.id===id)||null;}
  delete(id){const list=this.list().filter(s=>s.id!==id);this.write(SAVES_KEY,list);this.saves=list;}
}
