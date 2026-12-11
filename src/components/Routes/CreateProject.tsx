import ProjectTypeSelect from '@/components/common/ProjectTypeSelect';
import GroupSizeFields from '@/components/Teams/GroupSizeFields';
import type { ProjectType } from '@/types';
import React, { useEffect, useMemo, useState } from 'react';
import TurndownService from 'turndown';
import { keepLinkTargets } from '@/lib/turndown-links';
import PlateEditor from '@/components/common/plate-editor';
import StudentPreviewButton from '@/components/common/StudentPreview';
import type { Item } from '@/FormData';
import ChipSelector from '@/components/common/chip-selector';
import ItemSelectorDialog from '@/components/common/item-selector-dialog';
import CompetenceSelectorDialog from '@/components/common/CompetenceSelectorDialog';
import { Save, ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAlerts } from '@/context/use-alerts';
import { useMutation, useQuery } from '@apollo/client';
import { CREATE_PROJECT } from '../../graphql/CreateProject';
import { GET_QUALIFICATION_UNIT_PARTS } from '../../graphql/GetQualificationUnitParts';
import { GET_PROJECTS } from '../../graphql/GetProjects';
import { GET_PROJECT_TAGS } from '../../graphql/GetProjectTags';
import { useFormHandleManager } from '../../hooks/useFormHandleManager';
import { ASSIGN_TEACHING_PROJECT } from '../../graphql/AssignTeachingProject';
import { USER_SETUP } from '../../graphql/UserSetup';
import { GET_ASSIGNED_TEACHING_PROJECT_IDS } from '../../graphql/GetAssignedTeachingProjectIds';

const NewProjectForm: React.FC = () => {
    const navigate = useNavigate();
    const { addAlert } = useAlerts();
    const location = useLocation();
    // A copied project, or from the content editor the theme (includedInParts) and returnTo.
    const copiedProject = useMemo(() => location.state || {}, [location.state]);
    const back: string = copiedProject.returnTo ?? '/teacherprojects';
    const turndownService = keepLinkTargets(new TurndownService());
    const initialState = {
        name: '',
        description: '',
        materials: '',
        competenceRequirements: [],
        duration: 0,
        tags: [],
        includedInParts: [],
        isActive: false,
        type: 'NORMAL',
        groupMin: 2,
        groupMax: 4,
    };

    // Usable handles imported from formHandleManager.tsx
    const {
        formData,
        setFormData,
        selectorOpen,
        handleAdd,
        handleAddItem,
        handleRemoveItem,
        currentField,
        selectedItems,
        setSelectedItems,
        setSelectorOpen,
        handleChange,
        handleToggleActivity,
        handleEditorChange,
    } = useFormHandleManager(initialState);

    useEffect(() => {
        if (copiedProject && Object.keys(copiedProject).length > 0) {
            setFormData((prevFormData) => ({
                ...prevFormData,
                name: copiedProject.name || '',
                description: copiedProject.description || '',
                materials: copiedProject.materials || '',
                competenceRequirements: copiedProject.competenceRequirements || [],
                duration: Number(copiedProject.duration) || 0,
                includedInParts: copiedProject.includedInParts || [],
                tags: copiedProject.tags || [],
                isActive: copiedProject.isActive || false,
            }));

            setSelectedItems({
                tags: copiedProject.tags || [],
                competenceRequirements: copiedProject.competenceRequirements || [],
                includedInParts: copiedProject.includedInParts || [],
            });
        }
    }, [copiedProject, setFormData, setSelectedItems]);

    // Mutation for creating new project
    const [createProject, { loading, error, data }] = useMutation(CREATE_PROJECT, {
        refetchQueries: [{ query: GET_PROJECTS }],
    });

    // Queries for QualificationUnitParts and Tags
    const { loading: partsLoading, error: partsError, data: partsData } = useQuery(GET_QUALIFICATION_UNIT_PARTS);
    const { loading: projectTagsLoading, error: projectTagsError, data: projectTagsData, refetch } = useQuery(GET_PROJECT_TAGS);
    const [assignTeachingProject] = useMutation(ASSIGN_TEACHING_PROJECT, { refetchQueries: [GET_ASSIGNED_TEACHING_PROJECT_IDS] })
    const { loading: userLoading, data: userData } = useQuery(USER_SETUP)

    const [projectFollowing, setProjectFollowing] = useState(true)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Allows turndown to handle iframes and video as Markdown
        turndownService.addRule('iframes', {
            filter: ['iframe', 'video'],
            replacement: (content, node) => {
                const element = node as HTMLElement;
                const attrs = Array.from(element.attributes)
                    .map(attr => `${attr.name}="${attr.value}"`)
                    .join(' ');
                return `<${element.nodeName.toLowerCase()} ${attrs}>${content}</${element.nodeName.toLowerCase()}>`;
            }
        });

        // Modifies HTML to Markdown language using turndown before creating the new project
        const markdownDescription = turndownService.turndown(formData.description);
        const markdownMaterials = turndownService.turndown(formData.materials);

        const projectInput = {
            name: formData.name,
            description: markdownDescription,
            materials: markdownMaterials,
            duration: formData.duration,
            includedInParts: formData.includedInParts.map((part) => part.id),
            competenceRequirements: formData.competenceRequirements.map((competence) => competence.id),
            type: formData.type,
            ...(formData.type === 'GROUP' ? { groupMin: Number(formData.groupMin), groupMax: Number(formData.groupMax) } : {}),
            tags: formData.tags.map((tag) => tag.id),
            isActive: formData.isActive,
        }

        try {
            const response = await createProject({
                variables: { project: projectInput },
            })
            const created = response.data?.createProject;
            if (!created?.success || !created.project) {
                addAlert(created?.message ?? 'Projektin luonti epäonnistui.', 'error');
                return;
            }
            if (projectFollowing) {
                assignTeachingProject({ variables: { teacherId: userData.me.user.id, projectId: response.data.createProject.project.id } })
            }
            // A quick test's questions are added in editing (issue #77).
            const createdId = response.data?.createProject?.project?.id;
            navigate((formData.type === 'QUICK_TEST' || formData.type === 'TEST') && createdId ? `/teacherprojects/edit/${createdId}` : back);
        } catch (err) {
            addAlert(err instanceof Error ? err.message : 'Projektin luonti epäonnistui.', 'error');
        }
    };

    const getTitleAndButtonText = () => {
        switch (currentField) {
            case 'tags':
                return { title: 'Valitse Tunnisteet', buttonText: 'Lisää Tunnisteet' };
            case 'competenceRequirements':
                return { title: 'Valitse Osaamiset', buttonText: 'Lisää Osaamiset' };
            case 'includedInParts':
                return { title: 'Valitse Teemat', buttonText: 'Lisää Teemat' };
            default:
                return { title: '', buttonText: '' };
        }
    };

    const getItems = () => {
        if (partsLoading || projectTagsLoading) {
            return [];
        }
        if (partsError || projectTagsError) {
            return [];
        }

        // Returns selectable modal data based on selected field
        switch (currentField) {
            case 'tags':
                return projectTagsData ? projectTagsData.projectTags?.projectTags : [];
            case 'includedInParts':
                return partsData ? partsData.parts?.parts ?? [] : [];
            default:
                return [];
        }
    };

    const updateProjectTags = () => {
        refetch();
    };

    const { title, buttonText } = getTitleAndButtonText();
    const items = getItems();

    if (userLoading) return <p className="p-4">Loading user...</p>

    return (
        <form
            onSubmit={handleSubmit}
            className="mx-auto max-w-5xl space-y-6"
        >
            {/* Banner */}
            <div className="relative rounded-md border bg-muted px-6 py-4 text-center">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => navigate(back)}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-foreground hover:bg-accent hover:text-foreground"
                >
                    <ArrowLeft className="h-6 w-6" />
                </Button>
                <h2 className="text-2xl font-bold text-foreground">
                    Luo Projekti
                </h2>
            </div>

            {/* Form columns */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* Left column */}
                <div className="space-y-4">
                    <div>
                        <Label htmlFor="name">Projektin nimi</Label>
                        <Input
                            id="name"
                            name="name"
                            value={String(formData.name ?? '')}
                            onChange={handleChange}
                            className="mt-1"
                        />
                    </div>

                    <PlateEditor
                        label="Projektin kuvaus"
                        value={formData.description}
                        onChange={(content) => handleEditorChange(content, 'description')}
                        imageUpload
                    />

                    <PlateEditor
                        label="Materiaalit"
                        value={formData.materials}
                        onChange={(content) => handleEditorChange(content, 'materials')}
                        imageUpload
                    />
                </div>

                {/* Right column */}
                <div className="space-y-4">
                    <ProjectTypeSelect
                        value={formData.type as ProjectType}
                        onChange={type => setFormData(prev => ({ ...prev, type }))}
                    />
                        {formData.type === 'GROUP' && (
                            <GroupSizeFields min={Number(formData.groupMin)} max={Number(formData.groupMax)}
                                onChange={size => setFormData(prev => ({ ...prev, ...size }))} />
                        )}
                    {(formData.type === 'QUICK_TEST' || formData.type === 'TEST') && (
                        <p className="text-xs text-muted-foreground">Kysymykset lisätään tallennuksen jälkeen avautuvassa muokkauksessa.</p>
                    )}
                    <div>
                        <Label htmlFor="duration">Ajankäyttö</Label>
                        <Input
                            id="duration"
                            name="duration"
                            type="number"
                            value={formData.duration}
                            onChange={handleChange}
                            className="mt-1"
                        />
                    </div>

                    <ChipSelector
                        label="Teema"
                        items={formData.includedInParts}
                        onAdd={() => handleAddItem('includedInParts')}
                            onRemove={id => handleRemoveItem('includedInParts', id)}
                        currentField="includedInParts"
                    />

                    <ChipSelector
                        label="Osaamiset"
                        items={formData.competenceRequirements}
                        onAdd={() => handleAddItem('competenceRequirements')}
                            onRemove={id => handleRemoveItem('competenceRequirements', id)}
                        currentField="competenceRequirements"
                    />

                    <ChipSelector
                        label="Tunnisteet"
                        items={formData.tags}
                        onAdd={() => handleAddItem('tags')}
                            onRemove={id => handleRemoveItem('tags', id)}
                        currentField="tags"
                    />
                </div>
            </div>

            {/* Activity toggle */}
            <div className="rounded-md border p-4">
                <p className="mb-2 text-sm font-medium">Projektin tila</p>
                <div className="flex items-center justify-between">
                    <span className="text-sm">{formData.isActive ? 'Aktiivinen' : 'Ei aktiivinen'}</span>
                    <Switch checked={formData.isActive} onCheckedChange={(checked) => handleToggleActivity({ target: { checked } } as React.ChangeEvent<HTMLInputElement>)} />
                </div>
            </div>

            {/* Following toggle */}
            <div className="rounded-md border p-4">
                <p className="mb-2 text-sm font-medium">Projektin seuranta</p>
                <div className="flex items-center justify-between">
                    <span className="text-sm">{projectFollowing ? 'Seurannassa' : 'Ei seurannassa'}</span>
                    <Switch checked={projectFollowing} onCheckedChange={(checked) => setProjectFollowing(checked)} />
                </div>
            </div>

            {/* Submit, and the preview as the student sees it */}
            <div className="flex flex-wrap justify-center gap-2">
                <StudentPreviewButton kind="project" data={{
                    name: String(formData.name ?? ''),
                    description: String(formData.description ?? ''),
                    materials: String(formData.materials ?? ''),
                    duration: Number(formData.duration) || null,
                    themes: (formData.includedInParts ?? []) as Item[],
                }} />
                <Button type="submit" size="lg">
                    <Save className="mr-2 h-4 w-4" />
                    {loading ? 'Submitting...' : 'Luo Projekti'}
                </Button>
            </div>

            {error && <p className="text-center text-sm text-destructive">Virhe: {error.message}</p>}
            {data && <p className="text-center text-sm text-green-600">Projekti lisätty</p>}

            {currentField === 'competenceRequirements' ? (

                <CompetenceSelectorDialog

                    open={selectorOpen}

                    partIds={formData.includedInParts.map(part => String(part.id))}

                    selected={formData.competenceRequirements}

                    onSave={handleAdd}

                    onClose={() => setSelectorOpen(false)}

                />

            ) : (
                <ItemSelectorDialog
                    items={items}
                    title={title}
                    buttonText={buttonText}
                    open={selectorOpen}
                    selectedItems={selectedItems[currentField]}
                    onAdd={handleAdd}
                    onClose={() => setSelectorOpen(false)}
                    currentField={currentField}
                    updateProjectTags={updateProjectTags}
                />

            )}
        </form>
    );
};

export default NewProjectForm;
